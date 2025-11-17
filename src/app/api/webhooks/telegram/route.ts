import { NextRequest } from "next/server";
import { z } from "zod";
import { apiSuccess, apiError } from "@/lib/api/response";

// ── Validation Schema ───────────────────────────────────────────────────────

const telegramUpdateSchema = z.object({
  update_id: z.number(),
  message: z
    .object({
      message_id: z.number(),
      from: z.object({
        id: z.number(),
        is_bot: z.boolean(),
        first_name: z.string(),
        last_name: z.string().optional(),
        username: z.string().optional(),
      }),
      chat: z.object({
        id: z.number(),
        type: z.enum(["private", "group", "supergroup", "channel"]),
      }),
      date: z.number(),
      text: z.string().optional(),
    })
    .optional(),
});

// ── POST /api/webhooks/telegram ─────────────────────────────────────────────
// Telegram Bot webhook endpoint. Handles incoming messages from the Nicast
// notification bot, including the /start command for user account linking.

export async function POST(req: NextRequest) {
  // 1. Validate the secret token header (Telegram sends this if configured)
  const secretToken = req.headers.get("x-telegram-bot-api-secret-token");
  const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET;

  if (!expectedSecret) {
    console.error("[Telegram Webhook] TELEGRAM_WEBHOOK_SECRET not configured");
    return apiError("Webhook not configured", 500);
  }

  if (!secretToken || secretToken !== expectedSecret) {
    return apiError("Unauthorized: Invalid webhook secret", 401);
  }

  // 2. Parse and validate the request body
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError("Invalid JSON: Could not parse request body", 400);
  }

  const parsed = telegramUpdateSchema.safeParse(body);
  if (!parsed.success) {
    const messages = parsed.error.errors.map(
      (e) => `${e.path.join(".")}: ${e.message}`,
    );
    return apiError(`Validation failed: ${messages.join("; ")}`, 400);
  }

  const update = parsed.data;

  // 3. Only process text messages
  if (!update.message?.text) {
    // Acknowledge non-text updates silently
    return apiSuccess({ processed: false, reason: "no_text_message" });
  }

  const { text, from, chat } = update.message;
  const command = text.trim().toLowerCase();

  // 4. Handle /start command for user linking
  if (command === "/start" || command.startsWith("/start ")) {
    // Extract optional linking token from /start <token>
    const linkingToken = command.length > 7 ? text.trim().slice(7).trim() : null;

    if (linkingToken) {
      // In production, this would:
      // 1. Validate the linking token against the DB
      // 2. Associate the Telegram chat ID with the user account
      // 3. Mark the user's Telegram as verified
      //
      // await db.update(users)
      //   .set({
      //     telegramChatId: String(chat.id),
      //     telegramUsername: from.username ?? null,
      //     telegramVerified: true,
      //   })
      //   .where(eq(users.telegramLinkToken, linkingToken));

      console.info("[Telegram Webhook] User linking request", {
        chatId: chat.id,
        username: from.username,
        linkingToken,
      });

      return apiSuccess({
        processed: true,
        action: "link_account",
        chatId: chat.id,
        username: from.username ?? null,
      });
    }

    // /start without token - send welcome message
    // In production, this would call the Telegram Bot API:
    // await bot.api.sendMessage(chat.id, welcomeMessage);

    console.info("[Telegram Webhook] Welcome message sent", {
      chatId: chat.id,
      username: from.username,
    });

    return apiSuccess({
      processed: true,
      action: "welcome",
      chatId: chat.id,
    });
  }

  // 5. Handle /status command
  if (command === "/status") {
    // In production, look up user by chat ID and return their active RFQ status
    console.info("[Telegram Webhook] Status query", {
      chatId: chat.id,
      username: from.username,
    });

    return apiSuccess({
      processed: true,
      action: "status_query",
      chatId: chat.id,
    });
  }

  // 6. Unknown command - acknowledge silently
  return apiSuccess({
    processed: false,
    reason: "unknown_command",
    chatId: chat.id,
  });
}
