// app/api/users/me/route.ts

import { NextResponse } from "next/server";
import { connectToDatabase } from "@/app/lib/mongoose";
import UserModel from "@/app/lib/models/user";
import "@/app/lib/models/image"; // Required for populate("avatar")
import { normalizeUser, type UserLike } from '@iam/db';
import { requireAuth, UnauthorizedError } from "@/app/lib/utils/auth";

export async function GET() {
    try {
        const { id: userId } = await requireAuth();

        await connectToDatabase();

        const userDoc = await UserModel.findById(userId).populate(
            "avatar",
            "_id variants"
        ).lean<UserLike>();

        if (!userDoc) {
            return NextResponse.json({ error: "User not found" }, { status: 404 });
        }

        return NextResponse.json(normalizeUser(userDoc));
    } catch (err) {
        console.error("Failed to fetch full user:", err);
        if (err instanceof UnauthorizedError) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }
        return NextResponse.json(
            { error: "Internal server error" },
            { status: 500 }
        );
    }
}
