import type { RefObject } from "react";
import type { WhatsAppConversationBundle } from "./types";
import { WhatsAppChannelsPanel } from "./WhatsAppChannelsPanel";
import { WhatsAppConversationPanel } from "./WhatsAppConversationPanel";
import { WhatsAppConversationsPanel } from "./WhatsAppConversationsPanel";
import { WhatsAppHeroSection } from "./WhatsAppHeroSection";
import { WhatsAppManagerPanel } from "./WhatsAppManagerPanel";
import { WhatsAppReplyCard } from "./WhatsAppReplyCard";
import { WhatsAppRestaurantCard } from "./WhatsAppRestaurantCard";

export interface WhatsAppLayoutProps {
  realtimeConnected: boolean;
  realtimeStatusLabel: string;
  realtimeStatusDetail: string;
  readyPublicChannelsCount: number;
  conversationsCount: number;
  alertsCount: number;
  managerContactsCount: number;
  testing: boolean;
  soundEnabled: boolean;
  onRefetch: () => void;
  onToggleSound: () => void;
  onSendTest: () => void;
  onOpenSettings: () => void;
  conversations: Record<string, any>[];
  selectedConversationId: string | null;
  onSelectConversation: (id: string) => void;
  search: string;
  onSearchChange: (value: string) => void;
  channelFilter: string;
  onChannelFilterChange: (value: string) => void;
  operationalFilter: import("@/lib/messagingUi").ConversationOperationalFilter;
  onOperationalFilterChange: (value: import("@/lib/messagingUi").ConversationOperationalFilter) => void;
  unreadConversationCount: number;
  humanConversationCount: number;
  failedConversationCount: number;
  queuedConversationCount: number;
  realtimeIsStale: boolean;
  restaurantName: string;
  chefName: string;
  openingHours: string;
  restaurantLocation: string;
  bundle?: WhatsAppConversationBundle;
  hasPendingMessagesBelow: boolean;
  onScrollToEnd: (behavior?: ScrollBehavior) => void;
  onSetConversationMode: (status: "open" | "needs_human") => void;
  changingMode: boolean;
  messagesViewportRef: RefObject<HTMLDivElement | null>;
  onRetryMessage: (messageId: string) => void;
  retryingMessageId: string | null;
  channelLabel: string;
  reply: string;
  sending: boolean;
  onReplyChange: (value: string) => void;
  onClearReply: () => void;
  onSendReply: () => void;
  onReplyKeyDown: (event: import("react").KeyboardEvent<HTMLTextAreaElement>) => void;
  publicChannelsCount: number;
  publicDiagnostics: Record<string, any>[];
  tasksCount: number;
  alerts: Record<string, any>[];
  tasks: Record<string, any>[];
  documents: Record<string, any>[];
  contacts: Record<string, any>[];
}

export function WhatsAppLayout({
  realtimeConnected,
  realtimeStatusLabel,
  realtimeStatusDetail,
  readyPublicChannelsCount,
  conversationsCount,
  alertsCount,
  managerContactsCount,
  testing,
  soundEnabled,
  onRefetch,
  onToggleSound,
  onSendTest,
  onOpenSettings,
  conversations,
  selectedConversationId,
  onSelectConversation,
  search,
  onSearchChange,
  channelFilter,
  onChannelFilterChange,
  operationalFilter,
  onOperationalFilterChange,
  unreadConversationCount,
  humanConversationCount,
  failedConversationCount,
  queuedConversationCount,
  realtimeIsStale,
  restaurantName,
  chefName,
  openingHours,
  restaurantLocation,
  bundle,
  hasPendingMessagesBelow,
  onScrollToEnd,
  onSetConversationMode,
  changingMode,
  messagesViewportRef,
  onRetryMessage,
  retryingMessageId,
  channelLabel,
  reply,
  sending,
  onReplyChange,
  onClearReply,
  onSendReply,
  onReplyKeyDown,
  publicChannelsCount,
  publicDiagnostics,
  tasksCount,
  alerts,
  tasks,
  documents,
  contacts,
}: WhatsAppLayoutProps) {
  return (
    <div className="space-y-6 p-6">
      <WhatsAppHeroSection
        realtimeConnected={realtimeConnected}
        realtimeStatusLabel={realtimeStatusLabel}
        realtimeStatusDetail={realtimeStatusDetail}
        readyPublicChannelsCount={readyPublicChannelsCount}
        conversationsCount={conversationsCount}
        alertsCount={alertsCount}
        managerContactsCount={managerContactsCount}
        testing={testing}
        soundEnabled={soundEnabled}
        onRefetch={onRefetch}
        onToggleSound={onToggleSound}
        onSendTest={onSendTest}
        onOpenSettings={onOpenSettings}
      />

      <section className="grid gap-4 xl:grid-cols-[300px_minmax(0,1fr)_340px]">
        <aside className="space-y-4">
          <WhatsAppConversationsPanel
            conversations={conversations}
            selectedConversationId={selectedConversationId}
            onSelectConversation={onSelectConversation}
            search={search}
            onSearchChange={onSearchChange}
            channelFilter={channelFilter}
            onChannelFilterChange={onChannelFilterChange}
            operationalFilter={operationalFilter}
            onOperationalFilterChange={onOperationalFilterChange}
            unreadConversationCount={unreadConversationCount}
            humanConversationCount={humanConversationCount}
            failedConversationCount={failedConversationCount}
            queuedConversationCount={queuedConversationCount}
            realtimeConnected={realtimeConnected}
            realtimeIsStale={realtimeIsStale}
          />
          <WhatsAppRestaurantCard
            restaurantName={restaurantName}
            chefName={chefName}
            openingHours={openingHours}
            restaurantLocation={restaurantLocation}
          />
        </aside>

        <main className="space-y-4">
          <WhatsAppConversationPanel
            bundle={bundle}
            realtimeConnected={realtimeConnected}
            realtimeIsStale={realtimeIsStale}
            realtimeStatusDetail={realtimeStatusDetail}
            hasPendingMessagesBelow={hasPendingMessagesBelow}
            onScrollToEnd={onScrollToEnd}
            onSetConversationMode={onSetConversationMode}
            changingMode={changingMode}
            messagesViewportRef={messagesViewportRef}
            onRetryMessage={onRetryMessage}
            retryingMessageId={retryingMessageId}
          />
          <WhatsAppReplyCard
            channelLabel={channelLabel}
            selectedConversationId={selectedConversationId}
            reply={reply}
            sending={sending}
            onReplyChange={onReplyChange}
            onClearReply={onClearReply}
            onSendReply={onSendReply}
            onReplyKeyDown={onReplyKeyDown}
          />
        </main>

        <aside className="space-y-4">
          <WhatsAppChannelsPanel publicChannelsCount={publicChannelsCount} publicDiagnostics={publicDiagnostics} />
          <WhatsAppManagerPanel
            tasksCount={tasksCount}
            alerts={alerts}
            tasks={tasks}
            documents={documents}
            contacts={contacts}
          />
        </aside>
      </section>
    </div>
  );
}
