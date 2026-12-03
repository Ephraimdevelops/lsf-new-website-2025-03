import { useMutation, useQuery } from "convex/react";
import { useFocusEffect } from "expo-router";
import { useCallback } from "react";
import { api } from "../backend/api";

export function useConversationRead(resourceType: "case" | "legal_help_request" | "paralegal_chat", resourceId: string, ready: boolean, newest?: string) {
  const available = useQuery(api.ops.getSystemStatus, {})?.conversationReadAvailable === true;
  const markRead = useMutation(api.notifications.markConversationRead);
  useFocusEffect(useCallback(() => {
    if (ready && available) void markRead({ resourceType, resourceId }).catch(() => undefined);
  }, [available, markRead, newest, ready, resourceId, resourceType]));
}
