import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View, type ColorValue } from 'react-native';

import { rad, ui } from '@/tokens';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

function TabIcon({ name, color, focused }: { name: IconName; color: ColorValue; focused: boolean }) {
  // The tab bar always sends a string here, but its type also allows other values.
  const tint = typeof color === 'string' ? color : ui.textMuted;
  return (
    <View style={[styles.iconWrap, focused && styles.iconWrapActive]}>
      <Ionicons name={name} size={20} color={tint} />
    </View>
  );
}

export default function TabLayout() {
  return (
    <>
      <StatusBar style="light" />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: ui.accent,
          tabBarInactiveTintColor: ui.textMuted,
          tabBarLabelStyle: { fontSize: 12, fontWeight: '700', letterSpacing: 0.3, marginTop: 2 },
          tabBarStyle: {
            backgroundColor: ui.surface,
            borderTopColor: ui.border,
            borderTopWidth: 1,
            height: 72,
            paddingTop: 8,
          },
          sceneStyle: { backgroundColor: ui.bg },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Today',
            tabBarIcon: ({ color, focused }) => (
              <TabIcon name={focused ? 'battery-half' : 'battery-half-outline'} color={color} focused={focused} />
            ),
          }}
        />
        <Tabs.Screen
          name="appliances"
          options={{
            title: 'Appliances',
            tabBarIcon: ({ color, focused }) => (
              <TabIcon name={focused ? 'flash' : 'flash-outline'} color={color} focused={focused} />
            ),
          }}
        />
        <Tabs.Screen
          name="ask"
          options={{
            title: 'Ask',
            tabBarHideOnKeyboard: true,
            tabBarIcon: ({ color, focused }) => (
              <TabIcon
                name={focused ? 'chatbubble-ellipses' : 'chatbubble-ellipses-outline'}
                color={color}
                focused={focused}
              />
            ),
          }}
        />
      </Tabs>
    </>
  );
}

const styles = StyleSheet.create({
  iconWrap: {
    width: 52,
    height: 30,
    borderRadius: rad.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: { backgroundColor: ui.accentSoft },
});