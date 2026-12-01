"use server";

import crypto from "crypto";
import { requireAuthWithUsername } from "@/app/lib/utils/auth/utils";
import { connectToDatabase } from "@/app/lib/mongoose";
import Invitation from "@/app/lib/models/invitation";
import { sendInvitationEmail } from "@/app/lib/email";

export async function getSentInvitations(): Promise<{ id: string; email: string; createdAt: string }[]> {
    const { id: inviterId } = await requireAuthWithUsername();
    await connectToDatabase();
    const invitations = await Invitation.find({ inviterId, used: false }).sort({ createdAt: -1 }).lean();
    return invitations.map(i => ({
        id: String(i._id),
        email: i.inviteeEmail,
        createdAt: i.createdAt ? new Date(i.createdAt).toISOString() : new Date().toISOString(),
    }));
}

export async function checkExistingInvitation(email: string): Promise<boolean> {
    const { id: inviterId } = await requireAuthWithUsername();
    await connectToDatabase();
    const existing = await Invitation.findOne({
        inviterId,
        inviteeEmail: email.toLowerCase().trim(),
        used: false,
    }).lean();
    return !!existing;
}

export async function sendInviteAction(email: string) {
    const { id: inviterId, username } = await requireAuthWithUsername();
    await connectToDatabase();

    const token = crypto.randomBytes(32).toString("hex");
    await Invitation.create({ inviterId, inviteeEmail: email.toLowerCase().trim(), token });

    await sendInvitationEmail(email, username, token);
}
