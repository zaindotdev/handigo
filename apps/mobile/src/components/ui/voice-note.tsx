import { Ionicons } from "@expo/vector-icons";
import {
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  type AudioPlayer,
} from "expo-audio";
import { Pressable, Text, View } from "react-native";

let current: AudioPlayer | null = null; // only one voice note plays at a time

export const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

export function VoiceNote({ url }: { url: string }) {
  const player = useAudioPlayer(url);
  const { playing, currentTime, duration, didJustFinish } = useAudioPlayerStatus(player);
  const progress = duration ? Math.min(currentTime / duration, 1) : 0;

  async function toggle() {
    if (playing) return player.pause();
    try {
      current?.pause();
    } catch {
      // that player was already released
    }
    current = player;
    await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
    if (didJustFinish || (duration && currentTime >= duration)) await player.seekTo(0);
    player.play();
  }

  return (
    <View className="w-52 flex-row items-center gap-3 py-1">
      <Pressable
        onPress={() => void toggle()}
        accessibilityRole="button"
        accessibilityLabel={playing ? "Pause voice message" : "Play voice message"}
        className="h-10 w-10 items-center justify-center rounded-full bg-primary"
      >
        <Ionicons name={playing ? "pause" : "play"} size={20} color="#14110f" />
      </Pressable>
      <View className="h-1 flex-1 overflow-hidden rounded-full bg-border">
        <View className="h-full bg-primary" style={{ width: `${progress * 100}%` }} />
      </View>
      <Text className="font-body text-xs text-muted">{clock(currentTime || duration || 0)}</Text>
    </View>
  );
}
