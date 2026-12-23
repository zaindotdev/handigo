import { Stack } from "expo-router";
import React from "react";

const AuthLayout = () => {
  return (
    <Stack>
      <Stack.Screen name="login" options={{ headerShown: false }} />
      <Stack.Screen name="signup" options={{ headerShown: false }} />
      {/* <Stack.Screen name="forgot-password" options={{ headerShown: false }} /> // TODO: implement forgot password flow
      <Stack.Screen name="reset-password" options={{ headerShown: false }} />
      <Stack.Screen name="verify-email" options={{ headerShown: false }} /> */}
      <Stack.Screen name="login-email" options={{ headerShown: false }} />
      <Stack.Screen name="signup-email" options={{ headerShown: false }} />
    </Stack>
  );
};

export default AuthLayout;
