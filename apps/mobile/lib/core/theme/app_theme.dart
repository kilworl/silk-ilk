import 'package:material_ui/material_ui.dart';

/// Tema pensado para obra: alto contraste, botones grandes (uso con guantes y sol).
abstract final class AppTheme {
  static const _seed = Color(0xFF0F172A);

  static ThemeData light() {
    final scheme = ColorScheme.fromSeed(seedColor: _seed, primary: const Color(0xFF0369A1));
    return ThemeData(
      colorScheme: scheme,
      useMaterial3: true,
      scaffoldBackgroundColor: const Color(0xFFF8FAFC),
      appBarTheme: const AppBarTheme(backgroundColor: _seed, foregroundColor: Colors.white),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          minimumSize: const Size.fromHeight(56),
          textStyle: const TextStyle(fontSize: 17, fontWeight: FontWeight.w600),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(52)),
      ),
      inputDecorationTheme: const InputDecorationTheme(border: OutlineInputBorder(), filled: true),
    );
  }
}
