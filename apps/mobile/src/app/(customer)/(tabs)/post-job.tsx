import { Skeleton } from "@/components/ui/skeleton";
import { StateCard } from "@/components/ui/state-card";
import { api } from "@/lib/api";
import { MAX_BYTES, pickFiles, type LocalFile, type Source } from "@/lib/attachments";
import { iconFor } from "@/lib/service-icons";
import { useTranslation } from "@/store/language";
import { useServiceCategories } from "@/store/service-categories";
import { useServiceRequests } from "@/store/service-requests";
import { Ionicons } from "@expo/vector-icons";
import { isAxiosError } from "axios";
import { Image } from "expo-image";
import * as Location from "expo-location";
import { router, type Href } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const en = {
  heading: "Post a job",
  intro: "Tell technicians what you need. They'll send you their bids.",
  category: "Service",
  title: "Job title",
  titleHint: "e.g. Kitchen sink is leaking",
  details: "Details",
  detailsHint: "What's wrong, since when, and anything the technician should bring",
  photos: "Photos (optional)",
  camera: "Camera",
  gallery: "Gallery",
  remove: "Remove photo",
  budget: "Your budget",
  urgency: "How urgent?",
  LOW: "Flexible",
  MEDIUM: "Soon",
  HIGH: "Urgent",
  deadline: "Accept bids for",
  day: "1 day",
  threeDays: "3 days",
  week: "1 week",
  location: "Job location",
  useLocation: "Use my current location",
  updateLocation: "Update location",
  located: "Current location added",
  submit: "Post job",
  posted: "Job posted",
  postedBody: "You'll be notified when bids arrive.",
  needCategory: "Choose a service.",
  needTitle: "Use at least 5 characters.",
  needDetails: "Use at least 10 characters.",
  needBudget: "Enter an amount above 0.",
  needLocation: "Add the job location.",
  tooBig: "Each photo must be 10 MB or smaller.",
  cameraDenied: "Allow camera access in Settings to take a photo.",
  pickFailed: "Couldn't open that. Try again.",
  denied: "Location access is off.",
  settings: "Open settings",
  locationFailed: "Couldn't get your location. Try again.",
  failed: "Couldn't post your job. Try again.",
  loadFailed: "Couldn't load services.",
  retry: "Try again",
};

const ur: typeof en = {
  heading: "کام پوسٹ کریں",
  intro: "ماہرین کو بتائیں کہ آپ کو کیا چاہیے۔ وہ آپ کو بولیاں بھیجیں گے۔",
  category: "خدمت",
  title: "کام کا عنوان",
  titleHint: "مثلاً کچن کا سنک ٹپک رہا ہے",
  details: "تفصیل",
  detailsHint: "کیا خرابی ہے، کب سے ہے، اور ماہر کیا ساتھ لائے",
  photos: "تصاویر (اختیاری)",
  camera: "کیمرہ",
  gallery: "گیلری",
  remove: "تصویر ہٹائیں",
  budget: "آپ کا بجٹ",
  urgency: "کتنا ضروری ہے؟",
  LOW: "آرام سے",
  MEDIUM: "جلد",
  HIGH: "فوری",
  deadline: "بولیاں کب تک لیں",
  day: "1 دن",
  threeDays: "3 دن",
  week: "1 ہفتہ",
  location: "کام کی جگہ",
  useLocation: "میری موجودہ لوکیشن استعمال کریں",
  updateLocation: "لوکیشن تبدیل کریں",
  located: "موجودہ لوکیشن شامل ہو گئی",
  submit: "کام پوسٹ کریں",
  posted: "کام پوسٹ ہو گیا",
  postedBody: "بولیاں آنے پر آپ کو اطلاع ملے گی۔",
  needCategory: "خدمت منتخب کریں۔",
  needTitle: "کم از کم 5 حروف لکھیں۔",
  needDetails: "کم از کم 10 حروف لکھیں۔",
  needBudget: "0 سے زیادہ رقم لکھیں۔",
  needLocation: "کام کی جگہ شامل کریں۔",
  tooBig: "ہر تصویر 10 MB یا اس سے چھوٹی ہونی چاہیے۔",
  cameraDenied: "تصویر لینے کے لیے سیٹنگز میں کیمرے کی اجازت دیں۔",
  pickFailed: "نہیں کھل سکا۔ دوبارہ کوشش کریں۔",
  denied: "لوکیشن کی اجازت بند ہے۔",
  settings: "سیٹنگز کھولیں",
  locationFailed: "لوکیشن نہیں مل سکی۔ دوبارہ کوشش کریں۔",
  failed: "کام پوسٹ نہیں ہو سکا۔ دوبارہ کوشش کریں۔",
  loadFailed: "خدمات لوڈ نہیں ہو سکیں۔",
  retry: "دوبارہ کوشش کریں",
};

const MAX_PHOTOS = 5;
const SHADOW = { boxShadow: "0px 4px 12px rgba(20, 17, 15, 0.08)" };
const URGENCY = ["LOW", "MEDIUM", "HIGH"] as const;
const DEADLINES = [
  { key: "day", days: 1 },
  { key: "threeDays", days: 3 },
  { key: "week", days: 7 },
] as const;

type Place = { latitude: number; longitude: number; label: string };

const emptyForm = {
  categoryId: "",
  title: "",
  description: "",
  budget: "",
  urgency: "MEDIUM" as (typeof URGENCY)[number],
  days: 3 as number,
  place: null as Place | null,
  photos: [] as LocalFile[],
};

// The server only takes JPEG, PNG and WebP, and the file extension must match.
const asUpload = (file: LocalFile, index: number): LocalFile => {
  const type = ["image/png", "image/webp"].includes(file.type) ? file.type : "image/jpeg";
  const extension = type === "image/jpeg" ? "jpg" : type.split("/")[1];
  return { ...file, type, name: `job-${Date.now()}-${index}.${extension}` };
};

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <View className="mb-6">
      <Text className="mb-2 font-body-semibold text-sm text-foreground">{label}</Text>
      {children}
      {error && <Text className="mt-2 font-body text-xs text-danger">{error}</Text>}
    </View>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      className={`flex-1 items-center rounded-2xl border py-3 ${
        active ? "border-primary bg-primary-soft" : "border-border bg-surface"
      }`}
    >
      <Text className="font-body-semibold text-sm text-foreground">{label}</Text>
    </Pressable>
  );
}

export default function PostJob() {
  const { isRTL } = useTranslation();
  const text = isRTL ? ur : en;
  const align = isRTL ? "text-right" : "text-left";
  const input = `rounded-2xl border border-border bg-surface px-4 py-4 font-body text-base text-foreground ${align}`;

  const { categories, failed, fetch } = useServiceCategories();
  const [form, setForm] = useState(emptyForm);
  const [tried, setTried] = useState(false);
  const [locating, setLocating] = useState(false);
  const [posting, setPosting] = useState(false);

  useEffect(() => {
    void fetch();
  }, [fetch]);

  const update = (patch: Partial<typeof emptyForm>) => setForm((f) => ({ ...f, ...patch }));

  const budget = Number(form.budget);
  const errors = {
    category: form.categoryId ? undefined : text.needCategory,
    title: form.title.trim().length >= 5 ? undefined : text.needTitle,
    details: form.description.trim().length >= 10 ? undefined : text.needDetails,
    budget: budget > 0 && budget <= 99_999_999 ? undefined : text.needBudget,
    location: form.place ? undefined : text.needLocation,
  };
  const shown = (key: keyof typeof errors) => (tried ? errors[key] : undefined);

  const addPhotos = async (source: Source) => {
    try {
      const picked = await pickFiles(source, MAX_PHOTOS - form.photos.length);
      if (picked === "denied") return Alert.alert(text.cameraDenied);
      const fitting = picked.filter((file) => (file.size ?? 0) <= MAX_BYTES);
      if (fitting.length < picked.length) Alert.alert(text.tooBig);
      setForm((f) => ({
        ...f,
        photos: [...f.photos, ...fitting.map(asUpload)].slice(0, MAX_PHOTOS),
      }));
    } catch {
      Alert.alert(text.pickFailed);
    }
  };

  const locate = async () => {
    setLocating(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          text.denied,
          undefined,
          permission.canAskAgain
            ? undefined
            : [{ text: text.settings, onPress: () => void Linking.openSettings() }],
        );
        return;
      }
      const { coords } = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      // The address is only for display, so a failed lookup is fine.
      const [address] = await Location.reverseGeocodeAsync(coords).catch(() => []);
      const label = [address?.street ?? address?.name, address?.district, address?.city]
        .filter(Boolean)
        .join(", ");
      update({
        place: { latitude: coords.latitude, longitude: coords.longitude, label },
      });
    } catch {
      Alert.alert(text.locationFailed);
    } finally {
      setLocating(false);
    }
  };

  const submit = async () => {
    setTried(true);
    if (posting || !form.place || Object.values(errors).some(Boolean)) return;
    setPosting(true);

    const fields = {
      title: form.title.trim(),
      description: form.description.trim(),
      serviceCategoryId: form.categoryId,
      budget,
      urgencyLevel: form.urgency,
      jobLocation: { latitude: form.place.latitude, longitude: form.place.longitude },
      bidDeadline: new Date(Date.now() + form.days * 86_400_000).toISOString(),
    };

    try {
      if (form.photos.length) {
        const body = new FormData();
        for (const [key, value] of Object.entries(fields)) {
          body.append(key, typeof value === "object" ? JSON.stringify(value) : String(value));
        }
        for (const { uri, name, type } of form.photos) {
          body.append("images", { uri, name, type } as unknown as Blob);
        }
        await api.post("/service-requests", body, {
          headers: { "Content-Type": "multipart/form-data" },
          timeout: 120_000,
        });
      } else {
        await api.post("/service-requests", fields);
      }

      setForm(emptyForm);
      setTried(false);
      const requests = useServiceRequests.getState();
      void requests.fetchRecent();
      void requests.load(requests.status);
      router.navigate("/(customer)/(tabs)/bookings" as Href);
      Alert.alert(text.posted, text.postedBody);
    } catch (error) {
      const message = isAxiosError(error) ? error.response?.data?.error?.message : undefined;
      // Server messages are English only.
      Alert.alert(text.failed, isRTL ? undefined : message);
    } finally {
      setPosting(false);
    }
  };

  const services = () => {
    if (!categories) {
      if (failed)
        return <StateCard message={text.loadFailed} action={text.retry} onPress={fetch} />;
      return <Skeleton className="h-24 rounded-2xl" />;
    }
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -24 }}
        contentContainerStyle={{ paddingHorizontal: 24, paddingVertical: 8, gap: 12 }}
      >
        {categories.map((category) => {
          const active = category.id === form.categoryId;
          return (
            <Pressable
              key={category.id}
              onPress={() => update({ categoryId: category.id })}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={SHADOW}
              className={`h-24 w-24 items-center justify-center rounded-2xl border px-2 ${
                active ? "border-primary bg-primary-soft" : "border-border bg-surface"
              }`}
            >
              <Ionicons name={iconFor(category.name)} size={28} color="#ff6b00" />
              <Text
                numberOfLines={2}
                className="mt-2 text-center font-body text-xs text-foreground"
              >
                {category.name}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#faf7f4" }} edges={["top"]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 140 }}
        >
          <Text className={`pt-4 font-display text-2xl text-foreground ${align}`}>
            {text.heading}
          </Text>
          <Text className={`mb-6 mt-1 font-body text-sm text-muted ${align}`}>{text.intro}</Text>

          <Field label={text.category} error={shown("category")}>
            {services()}
          </Field>

          <Field label={text.title} error={shown("title")}>
            <TextInput
              value={form.title}
              onChangeText={(title) => update({ title })}
              placeholder={text.titleHint}
              placeholderTextColor="#a89f98"
              maxLength={150}
              className={input}
            />
          </Field>

          <Field label={text.details} error={shown("details")}>
            <TextInput
              value={form.description}
              onChangeText={(description) => update({ description })}
              placeholder={text.detailsHint}
              placeholderTextColor="#a89f98"
              multiline
              maxLength={5000}
              textAlignVertical="top"
              className={`min-h-32 ${input}`}
            />
          </Field>

          <Field label={text.photos}>
            <View className="flex-row flex-wrap gap-3">
              {form.photos.map((photo, index) => (
                <View key={photo.uri} className="h-20 w-20 overflow-hidden rounded-2xl">
                  <Image source={{ uri: photo.uri }} style={{ width: "100%", height: "100%" }} />
                  <Pressable
                    onPress={() => update({ photos: form.photos.filter((_, i) => i !== index) })}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={text.remove}
                    style={{ position: "absolute", top: 2, right: 2 }}
                  >
                    <Ionicons name="close-circle" size={22} color="#14110f" />
                  </Pressable>
                </View>
              ))}
              {form.photos.length < MAX_PHOTOS &&
                (
                  [
                    { source: "camera", icon: "camera-outline", label: text.camera },
                    { source: "photos", icon: "images-outline", label: text.gallery },
                  ] as const
                ).map((option) => (
                  <Pressable
                    key={option.source}
                    onPress={() => void addPhotos(option.source)}
                    accessibilityRole="button"
                    className="h-20 w-20 items-center justify-center rounded-2xl border border-dashed border-border bg-surface active:opacity-70"
                  >
                    <Ionicons name={option.icon} size={24} color="#ff6b00" />
                    <Text className="mt-1 font-body text-xs text-muted">{option.label}</Text>
                  </Pressable>
                ))}
            </View>
          </Field>

          <Field label={text.budget} error={shown("budget")}>
            <View className="flex-row items-center rounded-2xl border border-border bg-surface px-4">
              <Text className="font-body-semibold text-base text-muted">Rs</Text>
              <TextInput
                value={form.budget}
                onChangeText={(value) => update({ budget: value.replace(/\D/g, "") })}
                keyboardType="number-pad"
                placeholder="2000"
                placeholderTextColor="#a89f98"
                maxLength={8}
                className="flex-1 px-3 py-4 font-body text-base text-foreground"
              />
            </View>
          </Field>

          <Field label={text.urgency}>
            <View className="flex-row gap-3">
              {URGENCY.map((level) => (
                <Chip
                  key={level}
                  label={text[level]}
                  active={form.urgency === level}
                  onPress={() => update({ urgency: level })}
                />
              ))}
            </View>
          </Field>

          <Field label={text.deadline}>
            <View className="flex-row gap-3">
              {DEADLINES.map(({ key, days }) => (
                <Chip
                  key={key}
                  label={text[key]}
                  active={form.days === days}
                  onPress={() => update({ days })}
                />
              ))}
            </View>
          </Field>

          <Field label={text.location} error={shown("location")}>
            <Pressable
              onPress={() => void locate()}
              disabled={locating}
              accessibilityRole="button"
              className="flex-row items-center gap-3 rounded-2xl border border-border bg-surface p-4 active:opacity-70"
            >
              <View className="h-11 w-11 items-center justify-center rounded-full bg-primary-soft">
                {locating ? (
                  <ActivityIndicator color="#ff6b00" />
                ) : (
                  <Ionicons name="location-outline" size={22} color="#ff6b00" />
                )}
              </View>
              <View className="flex-1">
                <Text className="font-body-semibold text-sm text-foreground">
                  {form.place ? form.place.label || text.located : text.useLocation}
                </Text>
                {form.place && (
                  <Text className="mt-1 font-body text-xs text-muted">{text.updateLocation}</Text>
                )}
              </View>
            </Pressable>
          </Field>

          <Pressable
            onPress={() => void submit()}
            disabled={posting}
            accessibilityRole="button"
            className="h-14 items-center justify-center rounded-full bg-foreground active:opacity-80"
          >
            {posting ? (
              <ActivityIndicator color="#faf7f4" />
            ) : (
              <Text className="font-body-semibold text-base text-background">{text.submit}</Text>
            )}
          </Pressable>
          {tried && Object.values(errors).find(Boolean) && (
            <Text className="mt-3 text-center font-body text-xs text-danger">
              {Object.values(errors).find(Boolean)}
            </Text>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
