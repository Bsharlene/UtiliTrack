// UtiliTrack design system for the mobile app: Light Glass.
// Every screen builds on these tokens and components, so the look stays consistent.
// Glass here means translucent white surfaces, thin white rims and soft shadows over a
// gentle aqua-to-lavender background (no live blur, so it stays fast in Expo Go).
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  View, Text as RNText, TextInput, Pressable, ScrollView, ActivityIndicator, StyleSheet,
  Platform, Switch, Image, Keyboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

// ---------- design tokens ----------

export const colors = {
  bg: '#F7FAF9', // page background
  bg2: '#EEF7F5', // header and secondary background
  teal: '#E5F5F2', // soft aqua surface
  aqua: '#E5F5F2',
  seafoam: '#BCE9E0',
  lavender: '#EEEAFE',
  primary: '#1C7772', // primary teal: actions, active states
  primaryDark: '#16625E',
  primaryLight: 'rgba(28,119,114,0.10)',
  onPrimary: '#FFFFFF', // text on teal buttons
  violet: '#6C5DD3', // readable lavender for highlights and charts
  violetLight: '#EEEAFE',
  electricity: '#F2BD58', // electricity accent (icons, bars, fills)
  electricityInk: '#9A6A12', // electricity on white (text)
  electricityLight: 'rgba(242,189,88,0.20)',
  water: '#58A9E8', // water accent (icons, bars, fills)
  waterInk: '#2C74AE', // water on white (text)
  waterLight: 'rgba(88,169,232,0.16)',
  text: '#263F40',
  muted: '#718686',
  border: 'rgba(38,63,64,0.08)',
  borderStrong: 'rgba(38,63,64,0.16)',
  cardBorder: 'rgba(255,255,255,0.95)', // white glass rim
  cardTop: '#FFFFFF',
  card: 'rgba(255,255,255,0.74)',
  cardStrong: 'rgba(255,255,255,0.92)',
  input: 'rgba(255,255,255,0.95)',
  danger: '#C8494B',
  dangerLight: 'rgba(200,73,75,0.10)',
  warning: '#B7791F',
  warningLight: 'rgba(242,189,88,0.20)',
  success: '#23855A',
  successLight: 'rgba(35,133,90,0.10)',
  shadow: '#1C5A57',
};

// Inside a HeroCard (teal gradient) text switches to light colors automatically.
const OnDark = createContext(false);
const ON_DARK = {
  [colors.text]: '#FFFFFF',
  [colors.muted]: 'rgba(255,255,255,0.82)',
  [colors.primary]: '#FFFFFF',
  [colors.electricity]: '#FFE3A3',
  [colors.water]: '#CDE8FF',
  [colors.success]: '#C9F2DD',
  [colors.danger]: '#FFD6D6',
  [colors.warning]: '#FFE3A3',
  [colors.violet]: '#E4DEFF',
};
// On light surfaces the bright utility accents are swapped for darker inks when used as text.
const ON_LIGHT = {
  [colors.electricity]: colors.electricityInk,
  [colors.water]: colors.waterInk,
};

export const radius = { sm: 10, md: 14, lg: 20, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };

// Font files are loaded in App.js. Until they are ready (or if they fail), system fonts are used.
export const fonts = {
  heading: 'Poppins_600SemiBold',
  headingBold: 'Poppins_700Bold',
  body: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extraBold: 'Inter_800ExtraBold',
};
let fontsReady = false;
export const setFontsReady = (v) => { fontsReady = v; };

const INTER_BY_WEIGHT = { 400: fonts.body, 500: fonts.medium, 600: fonts.semibold, 700: fonts.bold, 800: fonts.extraBold, 900: fonts.extraBold };

/**
 * Text with UtiliTrack typography: large bold text uses Poppins (headings),
 * everything else uses Inter. Pass heading to force Poppins.
 */
export function Text({ style, heading, ...props }) {
  const onDark = useContext(OnDark);
  const flat = StyleSheet.flatten(style) || {};
  const base = flat.color || colors.text;
  const color = (onDark ? ON_DARK : ON_LIGHT)[base] || base;
  if (!fontsReady || flat.fontFamily) return <RNText {...props} style={[style, { color }]} />;
  const weight = Number(flat.fontWeight || 400);
  const size = flat.fontSize || 14;
  const useHeading = heading || (size >= 18 && weight >= 600);
  const fontFamily = useHeading
    ? (weight >= 700 ? fonts.headingBold : fonts.heading)
    : INTER_BY_WEIGHT[Math.round(weight / 100) * 100] || fonts.body;
  return <RNText {...props} style={[style, { color, fontFamily, fontWeight: undefined }]} />;
}

export function Icon({ name, size = 20, color = colors.text, style }) {
  return <Ionicons name={name} size={size} color={color} style={style} />;
}

/** Electricity bolt or water drop icon in its utility color. */
export function UtilityIcon({ utility, size = 18, boxed = false }) {
  const onDark = useContext(OnDark);
  const isE = utility === 'electricity';
  const tint = onDark ? ON_DARK[isE ? colors.electricity : colors.water] : isE ? '#E0A23A' : colors.water;
  const icon = <Ionicons name={isE ? 'flash' : 'water'} size={size} color={tint} />;
  if (!boxed) return icon;
  return (
    <View style={[styles.iconBox, { backgroundColor: onDark ? 'rgba(255,255,255,0.18)' : isE ? colors.electricityLight : colors.waterLight }]}>{icon}</View>
  );
}

// ---------- brand ----------

export const logoSource = require('../../assets/logo.png');
const LogoImage = Image;
const LOGO_RATIO = 1581 / 791; // keep the official logo's proportions

/** Official UtiliTrack logo with the wordmark beneath (stacked) or beside it. */
export function Brand({ size = 'lg', layout = 'stacked', logoOnly = false }) {
  const w = { sm: 64, md: 120, lg: 200 }[size];
  const logo = <LogoImage source={logoSource} style={{ width: w, height: w / LOGO_RATIO }} resizeMode="contain" accessibilityLabel="UtiliTrack logo" />;
  if (logoOnly) return logo;
  const words = (
    <View style={{ alignItems: layout === 'stacked' ? 'center' : 'flex-start' }}>
      <Text heading style={[styles.wordmark, size === 'sm' && { fontSize: 19 }]}>UtiliTrack</Text>
      <Text style={[styles.tagline, size === 'sm' && { fontSize: 9 }]}>UTILITY BILLING & TRACKING</Text>
    </View>
  );
  if (layout === 'row') {
    return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>{logo}{words}</View>;
  }
  return <View style={{ alignItems: 'center' }}>{logo}<View style={{ height: 10 }} />{words}</View>;
}

// ---------- layout ----------

/** Soft radial glow: stacked translucent circles fade out like a blurred light. */
function Glow({ size, color, style }) {
  const steps = [1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2];
  return (
    <View pointerEvents="none" style={[{ position: 'absolute', width: size, height: size, alignItems: 'center', justifyContent: 'center' }, style]}>
      {steps.map((k) => (
        <View key={k} style={{ position: 'absolute', width: size * k, height: size * k, borderRadius: size, backgroundColor: color }} />
      ))}
    </View>
  );
}

/** Soft light background: aqua at the top, lavender at the bottom, with gentle glows. */
export function Background({ children }) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <LinearGradient colors={[colors.bg2, colors.bg, '#F3F1FC']} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} />
      <Glow size={460} color="rgba(188,233,224,0.10)" style={{ top: -200, right: -180 }} />
      <Glow size={420} color="rgba(224,218,252,0.16)" style={{ bottom: -180, left: -200 }} />
      <Glow size={300} color="rgba(88,169,232,0.022)" style={{ top: 260, left: -160 }} />
      {children}
    </View>
  );
}

// ---------- keyboard-aware scrolling ----------
// Android apps now draw edge to edge, so the window no longer shrinks when the keyboard
// opens and fields near the bottom end up behind it. KeyboardAwareScrollView measures how
// much of the scroll area the keyboard covers, adds that much space at the bottom, and
// scrolls the focused field into view. It uses only React Native APIs, so it works in Expo Go.

const KeyboardScrollContext = createContext({ ensureVisible: () => {} });
const KEYBOARD_GAP = 24; // space kept between the focused field and the keyboard

export function KeyboardAwareScrollView({ children, contentContainerStyle, onScroll, ...props }) {
  const scrollRef = useRef(null);
  const frameRef = useRef(null);
  const scrollY = useRef(0);
  const keyboardTop = useRef(null);
  const [inset, setInset] = useState(0);

  const ensureVisible = useCallback((delay = 60) => {
    setTimeout(() => {
      const input = TextInput.State?.currentlyFocusedInput?.();
      const frame = frameRef.current;
      if (!input || !frame || !scrollRef.current || typeof input.measureInWindow !== 'function') return;
      frame.measureInWindow((fx, fy, fw, fh) => {
        input.measureInWindow((ix, iy, iw, ih) => {
          const top = fy + 8;
          const bottom = Math.min(fy + fh, keyboardTop.current ?? fy + fh) - KEYBOARD_GAP;
          let delta = 0;
          if (iy + ih > bottom) delta = iy + ih - bottom;
          else if (iy < top) delta = iy - top;
          if (delta) scrollRef.current?.scrollTo({ y: Math.max(0, scrollY.current + delta), animated: true });
        });
      });
    }, delay);
  }, []);

  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const onShow = (e) => {
      const screenY = e?.endCoordinates?.screenY;
      if (typeof screenY !== 'number') return;
      keyboardTop.current = screenY;
      frameRef.current?.measureInWindow((fx, fy, fw, fh) => {
        // How much of this scroll area the keyboard actually covers (0 if the window resized).
        setInset(Math.max(0, fy + fh - screenY));
        ensureVisible(Platform.OS === 'ios' ? 280 : 80);
      });
    };
    const onHide = () => {
      keyboardTop.current = null;
      setInset(0);
    };
    const subs = [Keyboard.addListener(showEvt, onShow), Keyboard.addListener(hideEvt, onHide)];
    return () => subs.forEach((s) => s.remove());
  }, [ensureVisible]);

  const flat = StyleSheet.flatten(contentContainerStyle) || {};
  return (
    <KeyboardScrollContext.Provider value={{ ensureVisible }}>
      <View ref={frameRef} style={{ flex: 1 }} collapsable={false}>
        <ScrollView
          ref={scrollRef}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="none"
          scrollEventThrottle={16}
          onScroll={(e) => { scrollY.current = e.nativeEvent.contentOffset.y; onScroll?.(e); }}
          {...props}
          contentContainerStyle={[flat, { paddingBottom: (flat.paddingBottom ?? 40) + inset }]}
        >
          {children}
        </ScrollView>
      </View>
    </KeyboardScrollContext.Provider>
  );
}

export function Screen({ children, scroll = true, padded = true, edges = ['bottom'] }) {
  const content = padded ? <View style={styles.padded}>{children}</View> : children;
  return (
    <Background>
      <SafeAreaView style={{ flex: 1 }} edges={edges}>
        {scroll ? (
          <KeyboardAwareScrollView contentContainerStyle={styles.screenContent}>
            {content}
          </KeyboardAwareScrollView>
        ) : (
          content
        )}
      </SafeAreaView>
    </Background>
  );
}

export function Title({ children, style }) {
  return <Text heading style={[styles.title, style]}>{children}</Text>;
}

export function Subtitle({ children, style }) {
  return <Text style={[styles.subtitle, style]}>{children}</Text>;
}

export function SectionTitle({ children, style }) {
  return <Text heading style={[styles.section, style]}>{children}</Text>;
}

export function Muted({ children, style }) {
  return <Text style={[styles.muted, style]}>{children}</Text>;
}

/** Translucent glass surface. */
export function Card({ children, style, accent, strong }) {
  return (
    <View style={[styles.card, strong && { backgroundColor: colors.cardStrong }, style]}>
      {accent ? <View pointerEvents="none" style={[styles.cardAccent, { backgroundColor: accent }]} /> : null}
      {children}
    </View>
  );
}

/** Highlighted glass card for the most important number on a screen. */
export function HeroCard({ children, style }) {
  return (
    <View style={[styles.heroShadow, style && { marginBottom: StyleSheet.flatten(style).marginBottom }]}>
      <View style={[styles.card, styles.hero, style, { marginBottom: 0 }]}>
        <LinearGradient
          colors={['#1C7772', '#25918A', '#4F9FD6']}
          locations={[0, 0.55, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View pointerEvents="none" style={styles.heroOrb} />
        <View pointerEvents="none" style={[styles.heroOrb, { width: 120, height: 120, top: undefined, bottom: -50, right: undefined, left: -30, opacity: 0.6 }]} />
        <OnDark.Provider value>{children}</OnDark.Provider>
      </View>
    </View>
  );
}

const buttonVariants = {
  primary: { bg: colors.primary, border: colors.primary, text: colors.onPrimary },
  secondary: { bg: 'rgba(255,255,255,0.85)', border: 'rgba(28,119,114,0.28)', text: colors.primary },
  danger: { bg: colors.dangerLight, border: 'rgba(200,73,75,0.35)', text: colors.danger },
  ghost: { bg: 'transparent', border: 'transparent', text: colors.primary },
};

export function Button({ title, onPress, variant = 'primary', disabled, loading, style, small, icon }) {
  const v = buttonVariants[variant] || buttonVariants.primary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        { backgroundColor: v.bg, borderColor: v.border },
        variant === 'primary' && styles.primaryGlow,
        (disabled || loading) && { opacity: 0.45 },
        pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] },
        style,
      ]}
    >
      {variant === 'primary' ? (
        <LinearGradient colors={['#1C7772', '#23918B']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: radius.md }]} />
      ) : null}
      {loading ? (
        <ActivityIndicator color={v.text} />
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {icon ? <Ionicons name={icon} size={small ? 15 : 18} color={v.text} /> : null}
          <Text style={[styles.buttonText, small && { fontSize: 14 }, { color: v.text }]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

/** Text field with label, error, hint, and an optional show/hide toggle for passwords. */
export function Field({ label, error, hint, style, secureTextEntry, onFocus, onBlur, ...props }) {
  const [hidden, setHidden] = useState(true);
  const [focused, setFocused] = useState(false);
  const { ensureVisible } = useContext(KeyboardScrollContext);
  const isPassword = !!secureTextEntry;
  return (
    <View style={[{ marginBottom: 14 }, style]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View
        style={[
          styles.inputWrap,
          focused && { borderColor: colors.primary, backgroundColor: '#FFFFFF', shadowColor: colors.primary, shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 0 } },
          error && { borderColor: colors.danger },
          props.editable === false && { opacity: 0.6 },
        ]}
      >
        <TextInput
          placeholderTextColor="#9AABAB"
          selectionColor={colors.primary}
          style={[styles.input, fontsReady && { fontFamily: fonts.body }, Platform.OS === 'web' && { outlineStyle: 'none' }]}
          secureTextEntry={isPassword && hidden}
          accessibilityLabel={label}
          {...props}
          onFocus={(e) => { setFocused(true); ensureVisible(); onFocus?.(e); }}
          onBlur={(e) => { setFocused(false); onBlur?.(e); }}
        />
        {isPassword ? (
          <Pressable
            onPress={() => setHidden(!hidden)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
            style={{ paddingHorizontal: 12 }}
          >
            <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text style={styles.error}>⚠ {error}</Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

/** Segmented control: options = [{ value, label }] */
export function Segmented({ options, value, onChange, style }) {
  return (
    <View style={[styles.segmented, style]} accessibilityRole="tablist">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[styles.segment, active && styles.segmentActive]}
          >
            <Text style={[styles.segmentText, active && { color: colors.primary }]} numberOfLines={1}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Checkbox({ label, value, onChange, style }) {
  return (
    <Pressable
      onPress={() => onChange(!value)}
      style={[styles.checkRow, style]}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: !!value }}
    >
      <View style={[styles.checkbox, value && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
        {value ? <Ionicons name="checkmark" size={16} color={colors.onPrimary} /> : null}
      </View>
      <Text style={{ color: colors.text, flex: 1 }}>{label}</Text>
    </Pressable>
  );
}

export function SwitchRow({ label, value, onChange }) {
  return (
    <View style={[styles.row, { paddingVertical: 6 }]}>
      <Text style={{ color: colors.text, flex: 1 }}>{label}</Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.primary, false: 'rgba(38,63,64,0.18)' }} thumbColor="#FFFFFF" ios_backgroundColor="rgba(38,63,64,0.18)" />
    </View>
  );
}

export function Row({ children, style }) {
  return <View style={[styles.row, style]}>{children}</View>;
}

/** Label on the left, value on the right. */
export function KV({ label, value, bold, color }) {
  return (
    <View style={styles.kv}>
      <Text style={[styles.kvLabel, bold && { fontWeight: '600', color: colors.text }]}>{label}</Text>
      <Text style={[styles.kvValue, bold && { fontWeight: '700' }, color && { color }]}>{value}</Text>
    </View>
  );
}

const BANNER_TONES = {
  info: [colors.primaryLight, colors.primary, 'information-circle'],
  warning: [colors.warningLight, colors.warning, 'warning'],
  danger: [colors.dangerLight, colors.danger, 'alert-circle'],
  success: [colors.successLight, colors.success, 'checkmark-circle'],
};

export function Banner({ children, tone = 'info', title, icon }) {
  const t = BANNER_TONES[tone];
  return (
    <View style={[styles.banner, { backgroundColor: t[0], borderColor: t[1] + '55' }]} accessibilityRole={tone === 'danger' ? 'alert' : undefined}>
      <Ionicons name={icon || t[2]} size={18} color={t[1]} style={{ marginRight: 10, marginTop: 1 }} />
      <View style={{ flex: 1 }}>
        {title ? <Text style={{ color: t[1], fontWeight: '700', marginBottom: 2 }}>{title}</Text> : null}
        <Text style={{ color: colors.text, opacity: 0.92 }}>{children}</Text>
      </View>
    </View>
  );
}

const TAG_TONES = {
  muted: ['rgba(38,63,64,0.06)', colors.muted],
  estimate: [colors.warningLight, colors.warning],
  paid: [colors.successLight, colors.success],
  unpaid: [colors.dangerLight, colors.danger],
  info: [colors.primaryLight, colors.primary],
  violet: [colors.violetLight, colors.violet],
};

/** Small status pill. Always has a text label, so status never relies on color alone. */
export function Tag({ children, tone = 'muted' }) {
  const onDark = useContext(OnDark);
  const t = TAG_TONES[tone];
  return (
    <View style={[styles.tag, onDark ? { backgroundColor: 'rgba(255,255,255,0.2)', borderColor: 'rgba(255,255,255,0.35)' } : { backgroundColor: t[0], borderColor: t[1] + '33' }]}>
      <Text style={{ color: onDark ? '#FFFFFF' : t[1], fontSize: 11, fontWeight: '600' }}>{children}</Text>
    </View>
  );
}

export function Loading({ text }) {
  return (
    <Background>
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
        {text ? <Text style={[styles.muted, { marginTop: 12 }]}>{text}</Text> : null}
      </View>
    </Background>
  );
}

export function Empty({ title, text, action, icon = 'file-tray-outline' }) {
  return (
    <View style={[styles.card, { alignItems: 'center', paddingVertical: 30 }]}>
      <View style={[styles.iconBox, { width: 52, height: 52, borderRadius: 16, marginBottom: 12, backgroundColor: colors.primaryLight }]}>
        <Ionicons name={icon} size={26} color={colors.primary} />
      </View>
      <Text heading style={[styles.section, { marginTop: 0, textAlign: 'center' }]}>{title}</Text>
      {text ? <Text style={[styles.muted, { textAlign: 'center', marginBottom: action ? 14 : 0 }]}>{text}</Text> : null}
      {action}
    </View>
  );
}

/** ▲ +9.1% style indicator. More usage is shown in red, less in green. */
export function ChangeBadge({ change, unit = '', money = false, formatMoney }) {
  if (!change || change.direction === 'none' || change.pct === null) {
    return <Text style={styles.muted}>No previous cycle to compare</Text>;
  }
  const up = change.direction === 'up';
  const same = change.direction === 'same';
  const color = same ? colors.muted : up ? colors.danger : colors.success;
  const arrow = same ? '•' : up ? '▲' : '▼';
  const diff = money && formatMoney ? formatMoney(Math.abs(change.diff)) : `${Math.abs(change.diff)}${unit ? ' ' + unit : ''}`;
  const word = same ? 'no change' : up ? `up ${diff}` : `down ${diff}`;
  return (
    <Text style={{ color, fontWeight: '600', fontSize: 13 }}>
      {arrow} {word} ({change.pct > 0 ? '+' : ''}{change.pct.toFixed(1)}%)
    </Text>
  );
}

const softShadow = {
  shadowColor: colors.shadow, shadowOpacity: 0.08, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 2,
};

export const styles = StyleSheet.create({
  padded: { padding: space.lg, width: '100%', maxWidth: 680, alignSelf: 'center' },
  screenContent: { paddingBottom: 40, flexGrow: 1 },
  wordmark: { fontSize: 30, fontWeight: '700', color: colors.text, letterSpacing: -0.3 },
  tagline: { fontSize: 10.5, fontWeight: '600', color: colors.primary, letterSpacing: 2, marginTop: 2 },
  title: { fontSize: 28, fontWeight: '700', color: colors.text, marginBottom: 4, letterSpacing: -0.4 },
  subtitle: { fontSize: 15, color: colors.muted, marginBottom: 18, lineHeight: 22 },
  section: { fontSize: 18, fontWeight: '600', color: colors.text, marginTop: 14, marginBottom: 10 },
  muted: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: space.lg,
    marginBottom: space.md,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    overflow: 'hidden',
    ...softShadow,
  },
  cardAccent: { position: 'absolute', left: 0, top: 16, bottom: 16, width: 4, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
  hero: { borderColor: 'rgba(255,255,255,0.45)', backgroundColor: colors.primary, padding: 20, borderRadius: 24 },
  heroShadow: {
    marginBottom: space.md, borderRadius: 24,
    shadowColor: colors.primary, shadowOpacity: 0.28, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 6,
  },
  heroOrb: { position: 'absolute', top: -60, right: -40, width: 180, height: 180, borderRadius: 90, backgroundColor: 'rgba(255,255,255,0.12)' },
  iconBox: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  button: {
    minHeight: 52, paddingVertical: 14, paddingHorizontal: 18, borderRadius: radius.md, alignItems: 'center',
    justifyContent: 'center', borderWidth: 1, marginVertical: 6, overflow: 'hidden',
  },
  primaryGlow: {
    shadowColor: colors.primary, shadowOpacity: 0.28, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 4,
  },
  buttonSmall: { minHeight: 40, paddingVertical: 8, paddingHorizontal: 14, marginVertical: 3 },
  buttonText: { fontSize: 16, fontWeight: '600' },
  label: { fontSize: 13, fontWeight: '600', color: '#4A6263', marginBottom: 7 },
  inputWrap: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.input, borderWidth: 1,
    borderColor: colors.borderStrong, borderRadius: radius.md, minHeight: 52,
  },
  input: {
    flex: 1, paddingHorizontal: 14, paddingVertical: 14, fontSize: 16, color: colors.text,
  },
  error: { color: colors.danger, fontSize: 13, marginTop: 6 },
  hint: { color: colors.muted, fontSize: 12, marginTop: 6 },
  segmented: {
    flexDirection: 'row', backgroundColor: 'rgba(28,119,114,0.07)', borderRadius: radius.md, borderWidth: 1,
    borderColor: 'rgba(28,119,114,0.08)', padding: 4, marginBottom: 14,
  },
  segment: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 11 },
  segmentActive: { backgroundColor: '#FFFFFF', ...softShadow, shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
  segmentText: { color: colors.muted, fontWeight: '600', fontSize: 13 },
  checkRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  checkbox: {
    width: 24, height: 24, borderRadius: 8, borderWidth: 1.5, borderColor: colors.borderStrong, backgroundColor: '#FFFFFF',
    marginRight: 12, alignItems: 'center', justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center' },
  kv: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  kvLabel: { color: colors.muted, fontSize: 14, flex: 1, paddingRight: 8 },
  kvValue: { color: colors.text, fontSize: 14, textAlign: 'right' },
  banner: { flexDirection: 'row', borderRadius: radius.md, padding: 14, marginBottom: 12, borderWidth: 1 },
  tag: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: radius.pill, marginLeft: 6, borderWidth: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
});