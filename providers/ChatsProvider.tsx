import createContextHook from "@nkzw/create-context-hook";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";

export interface Message {
  id: string;
  senderId: string;
  text: string;
  timestamp: string;
}

export interface Conversation {
  id: string;
  partnerId: string;
  partnerName: string;
  partnerAvatar: string;
  lastMessage: string;
  lastMessageTime: string;
  unread: number;
  messages: Message[];
}

export interface Community {
  id: string;
  name: string;
  description: string;
  memberCount: number;
  avatar: string;
  lastMessage: string;
  lastMessageTime: string;
  unread: number;
  messages: Message[];
}

export const [ChatsProvider, useChats] = createContextHook(() => {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const queryClient = useQueryClient();

  // Real-time message subscription
  useEffect(() => {
    const channel = supabase
      .channel("messages-all")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        () => {
          queryClient.invalidateQueries({ queryKey: ["conversations"] });
          queryClient.invalidateQueries({ queryKey: ["communities"] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  const conversationsQuery = useQuery({
    queryKey: ["conversations"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];

      const { data: matches, error } = await supabase
        .from("matches")
        .select(`
          *,
          user_a_profile:profiles!matches_user_a_fkey (id, username, avatar_url),
          user_b_profile:profiles!matches_user_b_fkey (id, username, avatar_url),
          messages (id, content, created_at, is_read, sender_id)
        `)
        .or(`user_a.eq."${user.id}",user_b.eq."${user.id}"`)
        .eq("status", "accepted");

      if (error) throw error;

      return (matches || []).map((m: any) => {
        const isUserA = m.user_a === user.id;
        const partner = isUserA ? m.user_b_profile : m.user_a_profile;
        const sortedMessages = (m.messages || []).sort((a: any, b: any) => 
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        );
        const lastMsg = sortedMessages[sortedMessages.length - 1];

        return {
          id: m.id,
          partnerId: partner.id,
          partnerName: partner.username,
          partnerAvatar: partner.avatar_url || "👤",
          lastMessage: lastMsg?.content || "No messages yet",
          lastMessageTime: lastMsg?.created_at || m.created_at,
          unread: m.messages.filter((msg: any) => !msg.is_read && msg.sender_id !== user.id).length,
          messages: sortedMessages.map((msg: any) => ({
            id: msg.id,
            senderId: msg.sender_id,
            text: msg.content,
            timestamp: msg.created_at,
          })),
        };
      });
    },
  });

  const communitiesQuery = useQuery({
    queryKey: ["communities"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("communities")
        .select(`
          *,
          community_members (count),
          messages (id, content, created_at, is_read, sender_id)
        `);

      if (error) throw error;

      return (data || []).map((c: any) => {
        const sortedMessages = (c.messages || []).sort((a: any, b: any) => 
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        );
        const lastMsg = sortedMessages[sortedMessages.length - 1];

        return {
          id: c.id,
          name: c.name,
          description: c.description,
          memberCount: c.community_members?.[0]?.count || 0,
          avatar: c.avatar_url || "🏘️",
          lastMessage: lastMsg?.content || "No messages yet",
          lastMessageTime: lastMsg?.created_at || c.created_at,
          unread: 0, 
          messages: sortedMessages.map((msg: any) => ({
            id: msg.id,
            senderId: msg.sender_id,
            text: msg.content,
            timestamp: msg.created_at,
          })),
        };
      });
    },
  });

  const sendMessageMutation = useMutation({
    mutationFn: async ({ matchId, communityId, text }: { matchId?: string, communityId?: string, text: string }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { data, error } = await supabase
        .from("messages")
        .insert({
          match_id: matchId,
          community_id: communityId,
          sender_id: user.id,
          content: text,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      queryClient.invalidateQueries({ queryKey: ["communities"] });
    },
  });

  useEffect(() => {
    if (conversationsQuery.data) {
      setConversations(conversationsQuery.data);
    }
  }, [conversationsQuery.data]);

  useEffect(() => {
    if (communitiesQuery.data) {
      setCommunities(communitiesQuery.data);
    }
  }, [communitiesQuery.data]);

  const sendMessage = (targetId: string, text: string) => {
    sendMessageMutation.mutate({
      matchId: targetId,
      text,
    });
  };

  const sendCommunityMessage = (targetId: string, text: string) => {
    sendMessageMutation.mutate({
      communityId: targetId,
      text,
    });
  };

  const createCommunity = async (name: string, description: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase.from("communities").insert({
      name,
      description,
      created_by: user.id,
    });

    if (error) throw error;
    queryClient.invalidateQueries({ queryKey: ["communities"] });
  };

  const markAsRead = async (matchId: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    await supabase
      .from("messages")
      .update({ is_read: true })
      .eq("match_id", matchId)
      .neq("sender_id", user.id);
    
    queryClient.invalidateQueries({ queryKey: ["conversations"] });
  };

  const markCommunityAsRead = async (communityId: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    await supabase
      .from("messages")
      .update({ is_read: true })
      .eq("community_id", communityId)
      .neq("sender_id", user.id);
    
    queryClient.invalidateQueries({ queryKey: ["communities"] });
  };

  return {
    conversations,
    communities,
    sendMessage,
    sendCommunityMessage,
    createCommunity,
    markAsRead,
    markCommunityAsRead,
    isLoading: conversationsQuery.isLoading || communitiesQuery.isLoading,
  };
});
