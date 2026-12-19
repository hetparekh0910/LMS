import type { VideoGrant } from "livekit-server-sdk";

// Instructors (hosts) publish media; students only watch, listen and chat.
export function grantFor(host: boolean, room: string): VideoGrant {
  return {
    room,
    roomJoin: true,
    canSubscribe: true,
    canPublish: host,
    canPublishData: true, // chat uses data messages
    roomAdmin: host,
  };
}