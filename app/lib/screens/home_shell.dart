import 'package:flutter/material.dart';
import '../state/app_state.dart';
import '../theme/liquid_theme.dart';
import '../widgets/liquid_glass.dart';
import 'posts_screen.dart';
import 'software_screen.dart';
import 'guestbook_screen.dart';
import 'more_screen.dart';

class HomeShell extends StatefulWidget {
  final AppState appState;
  const HomeShell({super.key, required this.appState});

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  int _index = 0;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final c = LiquidColors(isDark);
    final siteTitle = widget.appState.site['site_title']?.toString() ?? 'GlassForge';

    final pages = [
      PostsScreen(appState: widget.appState),
      SoftwareScreen(appState: widget.appState),
      GuestbookScreen(appState: widget.appState),
      MoreScreen(appState: widget.appState),
    ];

    return LiquidBackdrop(
      child: Scaffold(
        backgroundColor: Colors.transparent,
        extendBody: true,
        appBar: PreferredSize(
          preferredSize: const Size.fromHeight(66),
          child: SafeArea(
            bottom: false,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
              child: LiquidGlassCard(
                borderRadius: 999,
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                child: Row(
                  children: [
                    Container(
                      width: 28,
                      height: 28,
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(9),
                        gradient: LinearGradient(colors: [c.accent, c.accent2]),
                      ),
                      alignment: Alignment.center,
                      child: const Text(
                        'G',
                        style: TextStyle(color: Colors.white, fontWeight: FontWeight.w800),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        siteTitle,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontWeight: FontWeight.w700,
                          fontSize: 16,
                          color: c.textPrimary,
                        ),
                      ),
                    ),
                    IconButton(
                      visualDensity: VisualDensity.compact,
                      onPressed: widget.appState.toggleTheme,
                      icon: Icon(
                        widget.appState.isDark ? Icons.light_mode_rounded : Icons.dark_mode_rounded,
                        size: 20,
                        color: c.textPrimary,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
        body: IndexedStack(index: _index, children: pages),
        bottomNavigationBar: SafeArea(
          top: false,
          child: LiquidPillNav(
            currentIndex: _index,
            onTap: (i) => setState(() => _index = i),
            items: const [
              (icon: Icons.article_rounded, label: '文章'),
              (icon: Icons.download_for_offline_rounded, label: '软件'),
              (icon: Icons.chat_bubble_rounded, label: '留言'),
              (icon: Icons.grid_view_rounded, label: '更多'),
            ],
          ),
        ),
      ),
    );
  }
}
