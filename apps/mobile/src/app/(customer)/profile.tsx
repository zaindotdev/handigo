import { router } from "expo-router";
import { Screen } from "../../components/Screen";
import { useSession } from "@/store/session";

export default function Profile() {
  const signOut = () => {
    useSession.getState().signOut();
    router.replace("/login");
  };
  return (
    <Screen
      title="Profile"
      body="Account details will show here."
      actions={[{ label: "Sign out", onPress: signOut }]}
    />
  );
}
