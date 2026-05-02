import { syncMessagingChannelsFromSettings } from "../../messaging/service";
import { scanSupportState } from "./scan";

export async function fixSupportInconsistencies() {
  const repairedChannels = await syncMessagingChannelsFromSettings();
  const scan = await scanSupportState();
  return {
    ok: true,
    repairs: [
      {
        id: "channel_sync",
        channels: repairedChannels.map(channel => ({ code: channel.code, enabled: channel.enabled })),
      },
    ],
    scan,
  };
}
