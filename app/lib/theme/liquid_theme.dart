import 'package:flutter/material.dart';

class LiquidColors {
  final bool isDark;
  const LiquidColors(this.isDark);

  Color get bgBase => isDark ? const Color(0xFF070B14) : const Color(0xFFEEF3FB);
  Color get textPrimary => isDark ? const Color(0xFFF1F5F9) : const Color(0xFF0F172A);
  Color get textSecondary => isDark ? const Color(0xFFCBD5E1) : const Color(0xFF475569);
  Color get textMuted => isDark ? const Color(0xFF94A3B8) : const Color(0xFF64748B);
  Color get accent => isDark ? const Color(0xFF38BDF8) : const Color(0xFF007AFF);
  Color get accent2 => isDark ? const Color(0xFF818CF8) : const Color(0xFF5856D6);
  Color get success => isDark ? const Color(0xFF34D399) : const Color(0xFF10B981);
  Color get warning => isDark ? const Color(0xFFFBBF24) : const Color(0xFFF59E0B);
  Color get danger => isDark ? const Color(0xFFF87171) : const Color(0xFFEF4444);

  Color get glassTop => isDark
      ? const Color(0xFF1E293B).withValues(alpha: 0.62)
      : Colors.white.withValues(alpha: 0.74);
  Color get glassBottom => isDark
      ? const Color(0xFF0F172A).withValues(alpha: 0.44)
      : Colors.white.withValues(alpha: 0.44);
  Color get glassBorder => isDark
      ? Colors.white.withValues(alpha: 0.18)
      : Colors.white.withValues(alpha: 0.72);
  Color get glassSpecular => isDark
      ? Colors.white.withValues(alpha: 0.24)
      : Colors.white.withValues(alpha: 0.92);
  Color get inputBg => isDark
      ? const Color(0xFF0F172A).withValues(alpha: 0.55)
      : Colors.white.withValues(alpha: 0.62);

  Color get blob1 => isDark
      ? const Color(0xFF0EA5E9).withValues(alpha: 0.28)
      : const Color(0xFF60A5FA).withValues(alpha: 0.40);
  Color get blob2 => isDark
      ? const Color(0xFF6366F1).withValues(alpha: 0.26)
      : const Color(0xFFC4B5FD).withValues(alpha: 0.36);
  Color get blob3 => isDark
      ? const Color(0xFF14B8A6).withValues(alpha: 0.20)
      : const Color(0xFFFBB6CE).withValues(alpha: 0.30);
}

ThemeData buildLiquidTheme(bool isDark) {
  final c = LiquidColors(isDark);
  return ThemeData(
    useMaterial3: true,
    brightness: isDark ? Brightness.dark : Brightness.light,
    scaffoldBackgroundColor: c.bgBase,
    colorScheme: ColorScheme.fromSeed(
      seedColor: c.accent,
      brightness: isDark ? Brightness.dark : Brightness.light,
    ),
    textTheme: TextTheme(
      bodyMedium: TextStyle(color: c.textPrimary, fontSize: 14.5),
      titleLarge: TextStyle(color: c.textPrimary, fontWeight: FontWeight.w700),
    ),
  );
}
