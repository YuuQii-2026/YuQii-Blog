import 'package:flutter/material.dart';
import 'screens/home_shell.dart';
import 'state/app_state.dart';
import 'theme/liquid_theme.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final appState = AppState();
  await appState.init();
  runApp(GlassBlogApp(appState: appState));
}

class GlassBlogApp extends StatelessWidget {
  final AppState appState;
  const GlassBlogApp({super.key, required this.appState});

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: appState,
      builder: (context, _) {
        return MaterialApp(
          title: 'GlassBlog',
          debugShowCheckedModeBanner: false,
          theme: buildLiquidTheme(false),
          darkTheme: buildLiquidTheme(true),
          themeMode: appState.isDark ? ThemeMode.dark : ThemeMode.light,
          home: HomeShell(appState: appState),
        );
      },
    );
  }
}
