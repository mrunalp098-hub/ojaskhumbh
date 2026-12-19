import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import {
  LANGUAGE_NAMES,
  SYSTEM_PROMPT,
  SlidingWindowRateLimiter,
  buildGroundedContextPrompt,
  classifyTopic,
  extractFollowUps,
  formatSseEvent,
  isOriginAllowed,
  isPromptInjectionAttempt,
  ojasAiRequestSchema,
  selectDemoResponse,
} from './server/ojasAiCore.ts';
import { fetchGroundingData } from './server/firestoreGrounding.ts';

const PORT = Number(process.env.PORT ?? 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

function getConfiguredApiKey(): string {
  const aiKey = process.env.AI_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const candidate = aiKey || geminiKey || '';
  if (
    !candidate ||
    candidate === 'MY_GEMINI_API_KEY' ||
    candidate === 'MY_AI_API_KEY'
  ) {
    return '';
  }
  return candidate;
}

function getConfiguredModel(): string {
  const raw = process.env.AI_MODEL?.trim();
  return raw || 'gemini-3.5-flash-lite';
}

const rateLimiter = new SlidingWindowRateLimiter();

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  // Scoped CORS for /api/ojas-ai limited strictly to own domains
  app.use('/api/ojas-ai', (req, res, next) => {
    const origin = req.headers.origin;
    const host = req.headers.host;
    if (origin) {
      if (!isOriginAllowed(origin, host, process.env.APP_URL)) {
        res.status(403).json({ error: 'Origin not allowed.' });
        return;
      }
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/ojas-ai/status', (_req: Request, res: Response) => {
    const configured = getConfiguredApiKey().length > 0;
    res.json({ configured, demo: !configured });
  });

  app.post('/api/ojas-ai', async (req: Request, res: Response) => {
    const ip = getClientIp(req);
    const limitCheck = rateLimiter.checkAndConsume(ip);
    if (!limitCheck.allowed) {
      res.setHeader('Retry-After', String(limitCheck.retryAfterSeconds));
      res.status(429).json({
        error: 'rate_limit',
        reason: limitCheck.reason,
        retryAfterSeconds: limitCheck.retryAfterSeconds,
      });
      return;
    }

    const parsed = ojasAiRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'invalid_request' });
      return;
    }

    const { messages, language, context } = parsed.data;
    const lastMessage = messages[messages.length - 1];
    if (!lastMessage || lastMessage.role !== 'user') {
      res.status(400).json({ error: 'invalid_request' });
      return;
    }

    const apiKey = getConfiguredApiKey();
    const isDemo = apiKey.length === 0;
    const topicCategory = classifyTopic(lastMessage.content);
    const injectionDetected = isPromptInjectionAttempt(lastMessage.content);

    // Anonymous metadata-only log (NO message text or PII logged or stored)
    console.info(
      JSON.stringify({
        event: 'ojas_ai_request',
        language,
        timestamp: new Date().toISOString(),
        topicCategory,
        messageLength: lastMessage.content.length,
        demo: isDemo,
      }),
    );

    // Prepare SSE headers
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    let aborted = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        aborted = true;
      }
    });

    // Safe refusal for explicit prompt-injection attempts (never calls provider)
    if (injectionDetected) {
      const refusal = selectDemoResponse(lastMessage.content, language);
      res.write(formatSseEvent({ type: 'meta', demo: isDemo, language }));
      res.write(formatSseEvent({ type: 'delta', text: refusal.answer }));
      res.write(formatSseEvent({ type: 'done', followUps: refusal.followUps }));
      res.end();
      return;
    }

    // Demo mode when AI_API_KEY / GEMINI_API_KEY is missing
    if (isDemo) {
      const demoReply = selectDemoResponse(lastMessage.content, language);
      res.write(formatSseEvent({ type: 'meta', demo: true, language }));
      const words = demoReply.answer.split(' ');
      for (let i = 0; i < words.length; i++) {
        if (aborted) return;
        const chunk = (i === 0 ? '' : ' ') + words[i];
        res.write(formatSseEvent({ type: 'delta', text: chunk }));
        if (i % 4 === 0) await sleep(18);
      }
      if (!aborted) {
        res.write(formatSseEvent({ type: 'done', followUps: demoReply.followUps }));
        res.end();
      }
      return;
    }

    // Live AI mode via @google/genai Interactions API (streaming, stateless store: false)
    try {
      const groundingData = await fetchGroundingData(language);
      const groundedContext = buildGroundedContextPrompt(groundingData, context);
      const targetLanguageName = LANGUAGE_NAMES[language] ?? 'English';

      const systemInstruction = `${SYSTEM_PROMPT}\n\nActive visitor language: ${targetLanguageName} (${language}). Respond in ${targetLanguageName} unless the visitor explicitly asks for another of the 22 supported languages.\n\n${groundedContext}`;

      const historyText = messages
        .map((m) => `${m.role === 'user' ? 'Visitor' : 'OJAS AI'}: ${m.content}`)
        .join('\n\n');

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      res.write(formatSseEvent({ type: 'meta', demo: false, language }));

      let timeoutId: ReturnType<typeof setTimeout> | undefined;
      const upstreamTimeout = new Promise<never>((_, reject) => {
        timeoutId = setTimeout(() => reject(new Error('upstream_timeout')), 25_000);
        timeoutId.unref?.();
      });
      res.on('close', () => {
        if (timeoutId) clearTimeout(timeoutId);
      });

      const stream = await Promise.race([
        ai.interactions.create({
          model: getConfiguredModel(),
          system_instruction: systemInstruction,
          input: `Conversation so far:\n\n${historyText}\n\nRespond to the visitor's latest message concisely and follow all rules above.`,
          stream: true,
          store: false,
        }),
        upstreamTimeout,
      ]);
      if (timeoutId) clearTimeout(timeoutId);

      let accumulatedText = '';
      for await (const event of stream) {
        if (aborted) return;
        if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
          accumulatedText += event.delta.text;
          res.write(formatSseEvent({ type: 'delta', text: event.delta.text }));
        }
      }

      if (!aborted) {
        if (!accumulatedText.trim()) {
          res.write(formatSseEvent({ type: 'error', code: 'upstream_error' }));
          res.end();
          return;
        }
        const { followUps } = extractFollowUps(accumulatedText);
        res.write(formatSseEvent({ type: 'done', followUps }));
        res.end();
      }
    } catch {
      // Never leak raw provider error details to the client.
      if (!aborted) {
        res.write(formatSseEvent({ type: 'error', code: 'upstream_error' }));
        res.end();
      }
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.info(`OJAS 360 server listening on http://localhost:${PORT}`);
  });
}

void startServer();
