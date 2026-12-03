import { StaffNavigation } from "../../src/staff/StaffNavigation";
import { SupervisorNavigation } from "../../src/supervisor/SupervisorNavigation";
import { AdminNavigation } from "../../src/admin/AdminNavigation";
import { useWorkMode } from "../../src/work/WorkMode";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useQuery } from "convex/react";
import { useAuth } from "../../src/auth";
import { api } from "../../src/backend/api";
import { ParalegalNavigation } from "../../src/components/ParalegalNavigation";
import { Tabs } from "expo-router";
import { useLanguage } from "../../src/i18n";
import { FloatingTabBar } from "../../src/components/FloatingTabBar";

export default function TabLayout() {
  const { mode } = useWorkMode();
  const { t, locale } = useLanguage();
  const { isSignedIn } = useAuth();
  const access = useQuery(api.users.currentAccess, isSignedIn ? {} : "skip");
  const roles = access?.roles ?? [];
  return <Tabs tabBar={props => {
    const route = props.state.routes[props.state.index].name;
    const section = route === "index" ? "home" : route === "help" ? "messages" : route;
    const navigation = roles.includes("admin") ? <AdminNavigation />
      : mode !== "work" ? null
      : roles.includes("supervisor") ? <SupervisorNavigation />
      : roles.includes("staff") ? <StaffNavigation />
      : roles.some(role => role === "paralegal" || role === "provider_staff") ? <ParalegalNavigation current={section} />
      : null;
    return navigation
      ? <SafeAreaView edges={["bottom"]} style={{ backgroundColor: "white", paddingHorizontal: 24 }}>{navigation}</SafeAreaView>
      : <FloatingTabBar {...props} />;
  }} screenOptions={{
    headerShown: false,
    tabBarHideOnKeyboard: true,
  }}>
    <Tabs.Screen name="index" options={{ title: t("home"), tabBarIcon: ({ focused, color, size }) => <Ionicons name={focused ? "home" : "home-outline"} color={typeof color === "string" ? color : undefined} size={size} /> }} />
    <Tabs.Screen name="cases" options={{ title: locale === "sw" ? "Msaada wangu" : "My help", tabBarIcon: ({ focused, color, size }) => <Ionicons name={focused ? "folder" : "folder-outline"} color={typeof color === "string" ? color : undefined} size={size} /> }} />
    <Tabs.Screen name="help" options={{ title: locale === "sw" ? "Ujumbe" : "Messages", tabBarIcon: ({ focused, color, size }) => <Ionicons name={focused ? "chatbubble-ellipses" : "chatbubble-ellipses-outline"} color={typeof color === "string" ? color : undefined} size={size} /> }} />
    <Tabs.Screen name="learn" options={{ title: locale === "sw" ? "Hifadhi" : "Saved", tabBarIcon: ({ focused, color, size }) => <Ionicons name={focused ? "bookmark" : "bookmark-outline"} color={typeof color === "string" ? color : undefined} size={size} /> }} />
    <Tabs.Screen name="profile" options={{ title: t("profile"), tabBarIcon: ({ focused, color, size }) => <Ionicons name={focused ? "person" : "person-outline"} color={typeof color === "string" ? color : undefined} size={size} /> }} />
  </Tabs>;
}
