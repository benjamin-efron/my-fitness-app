import { useEffect, useRef, useState } from 'react';
import { Stack } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { TextInputProps } from 'react-native';

import { DOUBLE_TAP } from '@/constants/doubleTap';
import { colors, typography } from '@/constants/theme';
import { readSettings, useSignIn } from '@/signIn';
import type { UsableSettings } from '@/signIn';

/**
 * `/account` — sign in, and see who I'm signed in as. Nothing else in the app
 * needs it. Choosing a new password is part of this screen, because it only
 * makes sense halfway through signing in (see `openspec/specs/sign-in/spec.md`).
 */
export default function AccountScreen() {
  const [settings] = useState(() => readSettings());

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <Stack.Screen options={{ title: 'Account' }} />
      {settings.status === 'usable' && <Account settings={settings} />}
      {settings.status === 'missing' && <Text style={styles.body}>{"Signing in isn't set up in this build of the app."}</Text>}
      {settings.status === 'wrong' && (
        <Problem>{`Nobody can sign in, because this build of the app has a wrong setting: ${settings.setting}.`}</Problem>
      )}
    </ScrollView>
  );
}

function Account({ settings }: { settings: UsableSettings }) {
  const { state, open, signIn, choosePassword, askAgain, signOut } = useSignIn(settings);
  const triedAgainAt = useRef(-Infinity);

  useEffect(() => {
    open();
  }, [open]);

  function tryAgain(action: () => void) {
    triedAgainAt.current = Date.now();
    action();
  }

  /** Trying again can move Sign out under the finger, so the second half of a double tap mustn't sign out. */
  function signOutUnlessDoubleTap() {
    if (Date.now() - triedAgainAt.current >= DOUBLE_TAP) {
      signOut();
    }
  }

  switch (state.name) {
    case 'checking':
      return <Waiting label="Checking who's signed in" />;
    case 'storage failed':
      return (
        <>
          <Problem>
            {state.action === 'read'
              ? "This phone's secure storage couldn't be read, so the app can't tell whether you're signed in."
              : "What's left of your last sign-in couldn't be removed from this phone."}
          </Problem>
          <Button label="Try again" onPress={() => tryAgain(open)} />
        </>
      );
    case 'signed out':
    case 'signing in':
      return (
        <SignInForm
          firstEmail={state.email}
          busy={state.name === 'signing in'}
          problem={state.name === 'signed out' ? state.problem : undefined}
          advice={state.name === 'signed out' ? state.advice : undefined}
          onSignIn={signIn}
        />
      );
    case 'new password':
      return <NewPasswordForm busy={state.saving} problem={state.problem} onChoose={choosePassword} />;
    case 'signed in': {
      const { who, signingOut, problem } = state;
      return (
        <>
          <View style={styles.card}>
            <Text style={styles.label}>{"You're signed in."}</Text>
            {who === 'asking' && <Waiting label="Asking the backend who you are" />}
            {who !== 'asking' && 'id' in who && (
              <>
                <Text style={styles.muted}>The backend knows you by this ID:</Text>
                <Text style={styles.id} selectable>
                  {who.id}
                </Text>
              </>
            )}
            {who !== 'asking' && 'problem' in who && (
              <>
                <Problem>{who.problem}</Problem>
                <Button label="Try again" onPress={() => tryAgain(askAgain)} disabled={signingOut} />
              </>
            )}
          </View>
          {problem !== undefined && <Problem>{problem}</Problem>}
          <Button label="Sign out" onPress={signOutUnlessDoubleTap} disabled={signingOut} />
        </>
      );
    }
  }
}

function SignInForm({
  firstEmail,
  busy,
  problem,
  advice,
  onSignIn,
}: {
  firstEmail: string;
  busy: boolean;
  problem?: string;
  advice?: string;
  onSignIn: (email: string, password: string) => void;
}) {
  const [email, setEmail] = useState(firstEmail);
  const [password, setPassword] = useState('');

  return (
    <>
      <Text style={styles.body}>
        Sign in with the email and password you were given. Everything else in the app works without it.
      </Text>
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        editable={!busy}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="username"
      />
      <Field
        label="Password"
        value={password}
        onChangeText={setPassword}
        editable={!busy}
        secureTextEntry
        textContentType="password"
      />
      {problem !== undefined && <Problem>{problem}</Problem>}
      {advice !== undefined && <Problem>{advice}</Problem>}
      {busy && <Waiting label="Signing in" />}
      <Button
        label="Sign in"
        onPress={() => onSignIn(email, password)}
        disabled={busy || email.trim() === '' || password === ''}
      />
    </>
  );
}

function NewPasswordForm({
  busy,
  problem,
  onChoose,
}: {
  busy: boolean;
  problem?: string;
  onChoose: (password: string) => void;
}) {
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [differ, setDiffer] = useState(false);

  function save() {
    setDiffer(password !== again);
    if (password === again) {
      onChoose(password);
    }
  }

  function change(set: (text: string) => void) {
    return (text: string) => {
      setDiffer(false);
      set(text);
    };
  }

  const field = { editable: !busy, secureTextEntry: true, textContentType: 'newPassword' } as const;
  const shown = differ ? "These passwords aren't the same." : problem;
  return (
    <>
      <Text style={styles.body}>
        The password you were given is temporary. Choose your own to finish signing in. The app can&apos;t reset it
        later, so keep it somewhere safe.
      </Text>
      <Field label="New password" value={password} onChangeText={change(setPassword)} {...field} />
      <Field label="New password again" value={again} onChangeText={change(setAgain)} {...field} />
      {shown !== undefined && !busy && <Problem>{shown}</Problem>}
      {busy && <Waiting label="Saving your new password" />}
      <Button label="Save" onPress={save} disabled={busy || password === '' || again === ''} />
    </>
  );
}

function Field({ label, ...input }: { label: string } & TextInputProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput style={styles.input} accessibilityLabel={label} {...input} />
    </View>
  );
}

function Button({ label, onPress, disabled = false }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={() => {
        onPress(); // Returning its promise would make every test wait for the servers.
      }}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={[styles.button, disabled && styles.buttonDisabled]}
    >
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

function Problem({ children }: { children: string }) {
  return (
    <Text style={styles.problem} accessibilityLiveRegion="polite">
      {children}
    </Text>
  );
}

/** Says what the app is waiting for. iOS keeps it moving even while JavaScript is busy. */
function Waiting({ label }: { label: string }) {
  return (
    <View style={styles.waiting}>
      <ActivityIndicator color={colors.textMuted} />
      <Text style={styles.muted}>{`${label}…`}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 16,
    gap: 16,
  },
  body: {
    ...typography.label,
    color: colors.text,
  },
  muted: {
    ...typography.label,
    color: colors.textMuted,
  },
  problem: {
    ...typography.label,
    color: colors.warning,
  },
  card: {
    backgroundColor: colors.cardBackground,
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  id: {
    fontSize: 15,
    color: colors.text,
  },
  field: {
    gap: 6,
  },
  label: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
  },
  input: {
    backgroundColor: colors.cardBackground,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.text,
  },
  waiting: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  button: {
    backgroundColor: colors.text,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  buttonDisabled: {
    backgroundColor: colors.textMuted,
  },
  buttonText: {
    ...typography.cardTitle,
    color: colors.cardBackground,
  },
});
