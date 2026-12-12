// Screen 3: ask the Kahrix agent (agent/server.py) questions in plain language.
// The server keeps the conversation; we keep its session_id so follow-ups work.

import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { endChat, sendChat } from '@/api/agent';
import { mono, rad, space, ui } from '@/tokens';

type Message =
  | { id: number; role: 'user'; text: string }
  | { id: number; role: 'assistant'; text: string; tools: string[] };

const EXAMPLES = [
  'Will the battery last the night?',
  'Can I run the water heater now?',
  'When can I run the washing machine?',
];

const MAX_LENGTH = 500; // same limit as the server

export default function AskScreen() {
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<Message[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState<{ message: string; text: string } | null>(null);

  const nextId = useRef(0);
  const chatId = useRef(0); // bumped by "New chat" so late answers to an old chat are dropped
  const scroll = useRef<ScrollViewInstance>(null);

  const ask = useCallback(
    async (text: string, isRetry = false) => {
      const question = text.trim();
      if (!question || thinking) return;

      if (!isRetry) {
        setMessages((m) => [...m, { id: nextId.current++, role: 'user', text: question }]);
        setInput('');
      }
      setError(null);
      setThinking(true);

      const chat = chatId.current;
      try {
        const result = await sendChat(question, sessionId);
        if (chat !== chatId.current) return;
        setSessionId(result.session_id);
        setMessages((m) => [
          ...m,
          { id: nextId.current++, role: 'assistant', text: result.reply, tools: [...new Set(result.tools_used)] },
        ]);
      } catch (e) {
        if (chat === chatId.current) setError({ message: (e as Error).message, text: question });
      } finally {
        if (chat === chatId.current) setThinking(false);
      }
    },
    [sessionId, thinking],
  );

  const newChat = useCallback(() => {
    if (sessionId) void endChat(sessionId);
    chatId.current++;
    setSessionId(null);
    setMessages([]);
    setInput('');
    setError(null);
    setThinking(false);
  }, [sessionId]);

  const empty = messages.length === 0 && !thinking && !error;
  const canSend = input.trim().length > 0 && !thinking;

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { paddingTop: insets.top + space.lg }]}>
        <View style={styles.headerTop}>
          <Text style={styles.brand}>KAHRIX</Text>
          {messages.length > 0 || error ? (
            <Pressable
              onPress={newChat}
              accessibilityRole="button"
              accessibilityLabel="New chat"
              style={({ pressed }) => [styles.newChat, pressed && styles.pressed]}
            >
              <Ionicons name="add" size={16} color={ui.text} />
              <Text style={styles.newChatText}>New chat</Text>
            </Pressable>
          ) : null}
        </View>
        <Text style={styles.title}>Ask</Text>
      </View>

      <ScrollView
        ref={scroll}
        style={styles.flex}
        contentContainerStyle={styles.messages}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
      >
        {empty ? (
          <View style={styles.empty}>
            <Text style={styles.intro}>Ask about your battery, power cuts or when to run an appliance.</Text>
            {EXAMPLES.map((q) => (
              <Pressable
                key={q}
                onPress={() => ask(q)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.example, pressed && styles.pressed]}
              >
                <Text style={styles.exampleText}>{q}</Text>
                <Ionicons name="arrow-forward" size={16} color={ui.accent} />
              </Pressable>
            ))}
          </View>
        ) : null}

        {messages.map((m) =>
          m.role === 'user' ? (
            <View key={m.id} style={[styles.bubble, styles.user]}>
              <Text style={styles.userText}>{m.text}</Text>
            </View>
          ) : (
            <View key={m.id} style={styles.assistantWrap}>
              <View style={[styles.bubble, styles.assistant]}>
                <Text style={styles.assistantText}>{m.text}</Text>
              </View>
              {m.tools.length > 0 ? <Text style={styles.tools}>checked: {m.tools.join(', ')}</Text> : null}
            </View>
          ),
        )}

        {thinking ? (
          <View
            style={[styles.bubble, styles.assistant, styles.thinking]}
            accessibilityLiveRegion="polite"
            accessibilityLabel="Thinking"
          >
            <ActivityIndicator size="small" color={ui.accent} />
            <Text style={styles.thinkingText}>Thinking…</Text>
          </View>
        ) : null}

        {error ? (
          <View style={styles.error} accessibilityLiveRegion="polite">
            <Text style={styles.errorText}>{error.message}</Text>
            <Pressable
              onPress={() => ask(error.text, true)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.retry, pressed && styles.pressed]}
            >
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>

      <View style={styles.composer}>
        <TextInput
          style={styles.input}
          value={input}
          onChangeText={setInput}
          placeholder="Ask a question…"
          placeholderTextColor={ui.textFaint}
          maxLength={MAX_LENGTH}
          multiline
          submitBehavior="submit"
          returnKeyType="send"
          onSubmitEditing={() => ask(input)}
          accessibilityLabel="Question"
        />
        <Pressable
          onPress={() => ask(input)}
          disabled={!canSend}
          accessibilityRole="button"
          accessibilityLabel="Send"
          accessibilityState={{ disabled: !canSend }}
          style={({ pressed }) => [styles.send, !canSend && styles.sendDisabled, pressed && styles.pressed]}
        >
          <Ionicons name="arrow-up" size={20} color={canSend ? ui.bg : ui.textFaint} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ui.bg },
  flex: { flex: 1 },
  pressed: { opacity: 0.75 },

  header: {
    paddingHorizontal: space.lg,
    paddingBottom: space.md,
    maxWidth: 720,
    width: '100%',
    alignSelf: 'center',
  },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 32 },
  brand: { fontFamily: mono, fontSize: 12, letterSpacing: 3, color: ui.accent },
  title: { fontSize: 34, fontWeight: '800', color: ui.text, marginTop: 2, letterSpacing: -0.5 },
  newChat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: space.md,
    minHeight: 32,
    borderRadius: rad.pill,
    borderWidth: 1,
    borderColor: ui.borderStrong,
    backgroundColor: ui.raised,
  },
  newChatText: { fontSize: 13, fontWeight: '700', color: ui.text },

  messages: {
    padding: space.lg,
    gap: space.md,
    maxWidth: 720,
    width: '100%',
    alignSelf: 'center',
  },

  empty: { gap: space.md },
  intro: { fontSize: 14, color: ui.textMuted, marginBottom: space.xs },
  example: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    backgroundColor: ui.surface,
    borderRadius: rad.lg,
    borderWidth: 1,
    borderColor: ui.border,
    paddingHorizontal: space.lg,
    minHeight: 52,
  },
  exampleText: { flexShrink: 1, fontSize: 15, fontWeight: '600', color: ui.text },

  bubble: { maxWidth: '85%', borderRadius: rad.lg, paddingHorizontal: space.lg, paddingVertical: space.md },
  user: { alignSelf: 'flex-end', backgroundColor: ui.accent, borderBottomRightRadius: rad.sm / 2 },
  userText: { fontSize: 15, lineHeight: 21, color: ui.bg, fontWeight: '500' },
  assistantWrap: { alignSelf: 'flex-start', maxWidth: '85%' },
  assistant: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    backgroundColor: ui.surface,
    borderWidth: 1,
    borderColor: ui.border,
    borderBottomLeftRadius: rad.sm / 2,
  },
  assistantText: { fontSize: 15, lineHeight: 22, color: ui.text },
  tools: { fontFamily: mono, fontSize: 11, color: ui.textFaint, marginTop: space.xs, marginLeft: space.sm },
  thinking: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  thinkingText: { fontSize: 14, color: ui.textMuted },

  error: {
    backgroundColor: ui.dangerSoft,
    borderRadius: rad.lg,
    borderWidth: 1,
    borderColor: 'rgba(255, 107, 107, 0.35)',
    padding: space.lg,
    gap: space.md,
  },
  errorText: { fontSize: 14, lineHeight: 20, color: ui.danger },
  retry: {
    alignSelf: 'flex-start',
    minHeight: 36,
    paddingHorizontal: space.lg,
    borderRadius: rad.pill,
    backgroundColor: ui.danger,
    justifyContent: 'center',
  },
  retryText: { fontSize: 14, fontWeight: '700', color: ui.bg },

  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderTopWidth: 1,
    borderTopColor: ui.border,
    backgroundColor: ui.bg,
    maxWidth: 720,
    width: '100%',
    alignSelf: 'center',
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    backgroundColor: ui.surface,
    borderRadius: rad.lg,
    borderWidth: 1,
    borderColor: ui.border,
    paddingHorizontal: space.lg,
    paddingTop: 12,
    paddingBottom: 12,
    fontSize: 15,
    color: ui.text,
  },
  send: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: ui.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: { backgroundColor: ui.raised },
});
