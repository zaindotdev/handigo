import { clock } from "@/components/ui/voice-note";
import type { LocalFile } from "@/lib/attachments";
import { Ionicons } from "@expo/vector-icons";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import * as Haptics from "expo-haptics";
import { useEffect, useRef } from "react";
import { Alert, Pressable, Text, View } from "react-native";

const MAX_SECONDS = 300; // keeps the file well under the 10 MB limit

type Props = { onSend: (file: LocalFile) => void; onClose: () => void };

// Starts recording when mounted
export function VoiceRecorder({ onSend, onClose }: Props) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const { durationMillis, isRecording } = useAudioRecorderState(recorder, 200);
  const done = useRef(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { granted } = await requestRecordingPermissionsAsync();
        if (cancelled) return;
        if (!granted) {
          Alert.alert("Allow microphone access in Settings to record.");
          return onClose();
        }
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
        await recorder.prepareToRecordAsync();
        if (cancelled) return;
        recorder.record();
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      } catch {
        Alert.alert("Couldn't start recording. Try again.");
        onClose();
      }
    })();
    return () => {
      cancelled = true;
      void setAudioModeAsync({ allowsRecording: false });
    };
    // run once per recording
  }, []);

  useEffect(() => {
    if (isRecording && durationMillis >= MAX_SECONDS * 1000) recorder.pause();
  }, [isRecording, durationMillis, recorder]);

  async function finish(send: boolean) {
    if (done.current) return;
    done.current = true;
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false });
      if (send && recorder.uri && durationMillis >= 1000) {
        onSend({
          uri: recorder.uri,
          name: `voice-${Date.now()}.m4a`,
          type: "audio/mp4",
        } as LocalFile);
      }
    } catch {
      if (send) Alert.alert("Couldn't save the recording.");
    }
    onClose();
  }

  return (
    <View className="flex-row items-center gap-3 px-4 py-2">
      <Pressable
        onPress={() => void finish(false)}
        accessibilityRole="button"
        accessibilityLabel="Discard recording"
        className="h-12 w-12 items-center justify-center rounded-full border border-border bg-surface"
      >
        <Ionicons name="trash-outline" size={22} color="#dc2626" />
      </Pressable>
      <View className="h-12 flex-1 flex-row items-center gap-2 rounded-3xl border border-border bg-surface px-4">
        <Ionicons name="mic" size={18} color="#dc2626" />
        <Text className="font-body text-base text-foreground">{clock(durationMillis / 1000)}</Text>
      </View>
      <Pressable
        onPress={() => void finish(true)}
        disabled={durationMillis < 1000}
        accessibilityRole="button"
        accessibilityLabel="Send voice message"
        className="h-12 w-12 items-center justify-center rounded-full bg-primary"
      >
        <Ionicons name="send" size={20} color="#14110f" />
      </Pressable>
    </View>
  );
}
