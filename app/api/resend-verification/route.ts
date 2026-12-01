import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/app/lib/mongoose";
import UserModel from "@/app/lib/models/user";
import { sendVerificationCodeEmail } from "@/app/lib/email";
import { checkVerifyCodeRateLimit, getIp } from "@/app/lib/utils/rate-limit";
import { generateVerificationCode } from "@/app/lib/utils/verification-code";

export async function POST(req: NextRequest) {
  if (!checkVerifyCodeRateLimit(getIp(req))) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }
  try {
    const { email } = await req.json();

    if (!email) {
      return NextResponse.json({ error: "Email is required" }, { status: 400 });
    }

    await connectToDatabase();

    const user = await UserModel.findOne({ email });

    // Return success regardless to avoid leaking which emails are registered
    if (!user || user.verified) {
      return NextResponse.json({ success: true });
    }

    const verifyToken = generateVerificationCode();
    const verifyTokenExpires = new Date(Date.now() + 10 * 60 * 1000);
    user.verifyToken = verifyToken;
    user.verifyTokenExpires = verifyTokenExpires;
    user.verifyAttempts = 0;  // reset attempts on resend
    await user.save();

    await sendVerificationCodeEmail(email, verifyToken, user.username);

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Resend verification error:", err);
    return NextResponse.json({ error: "Failed to resend verification email" }, { status: 500 });
  }
}
