import { NextResponse } from "next/server";
import { Bot } from "grammy";
import { getAuthSession } from "@/lib/auth/session";

/**
 * GET /api/test-telegram — Send a test message to verify Telegram bot works.
 * Also sets up a one-time getUpdates call to find your chat ID.
 * Requires admin authentication.
 */
export async function GET(): Promise<NextResponse> {
  const session = await getAuthSession();
  if (!session || !["super_admin", "admin"].includes(session.user.role)) {
    return NextResponse.json(
      { success: false, error: "Admin authentication required" },
      { status: 401 },
    );
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    return NextResponse.json(
      { success: false, error: "TELEGRAM_BOT_TOKEN not set" },
      { status: 500 },
    );
  }

  try {
    const bot = new Bot(token);

    // Step 1: Get bot info
    const me = await bot.api.getMe();

    // Step 2: Check for recent messages to find chat IDs
    const updates = await bot.api.getUpdates({ limit: 10, timeout: 0 });

    const chatIds = updates
      .filter((u) => u.message)
      .map((u) => ({
        chatId: u.message!.chat.id,
        username: u.message!.from?.username ?? "unknown",
        firstName: u.message!.from?.first_name ?? "unknown",
        text: u.message!.text ?? "",
      }));

    // Step 3: If we found any chat IDs, send a test message to the first one
    let sentTo: number | null = null;
    if (chatIds.length > 0) {
      const targetChat = chatIds[0]!;
      const message = [
        "🔔 [NEW RFQ]",
        "",
        "RFQ: RFQ-2503-TEST",
        "Subject: Forged Steel Flanges — Test Notification",
        "Client: Haifa Petrochemical Ltd",
        "Status: MARKETING REVIEW",
        "Priority: HIGH",
        "",
        "AI Feasibility Score: 87/100",
        "SLA Deadline: 48 business hours",
        "",
        `View: ${process.env.NEXTAUTH_URL ?? "http://localhost:3001"}/rfqs/test`,
        "",
        "— Nicast CRM Bot 🤖",
      ].join("\n");

      await bot.api.sendMessage(targetChat.chatId, message);
      sentTo = targetChat.chatId;
    }

    return NextResponse.json({
      success: true,
      data: {
        bot: { id: me.id, username: me.username, firstName: me.first_name },
        recentChats: chatIds,
        sentTestMessageTo: sentTo,
        instructions: sentTo
          ? `Test message sent to chat ${sentTo}!`
          : "No messages found. Send /start to @nicast_crm_bot on Telegram first, then hit this endpoint again.",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[TestTelegram] Error: ${message}`);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
