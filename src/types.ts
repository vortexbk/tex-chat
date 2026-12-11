export type ChatUser = { uid: string; displayName: string; email: string; photoURL: string; online?: boolean; lastSeen?: number };
export type ChatMessage = { id: string; text: string; senderId: string; senderName: string; createdAt: number; type?: "text" | "image" | "file" | "audio"; fileUrl?: string; fileName?: string; replyToId?: string; editedAt?: number; pinnedAt?: number; pinnedBy?: string };
export type Conversation = { id: string; title: string; members: string[]; memberRoles?: Record<string, "owner" | "admin" | "member">; isGroup: boolean; updatedAt?: number; lastMessage?: string };
