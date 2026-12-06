import 'package:flutter/material.dart';
import '../services/api_client.dart';
import '../state/app_state.dart';
import '../theme/liquid_theme.dart';
import '../widgets/liquid_glass.dart';
import 'software_detail_screen.dart';

class SoftwareScreen extends StatefulWidget {
  final AppState appState;
  const SoftwareScreen({super.key, required this.appState});

  @override
  State<SoftwareScreen> createState() => _SoftwareScreenState();
}

class _SoftwareScreenState extends State<SoftwareScreen> {
  static const _platforms = ['全部', 'Windows', 'Android', 'macOS', 'Linux'];
  String _platform = '全部';
  List<dynamic> _items = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final res = await widget.appState.api.getSoftwareList(
        platform: _platform == '全部' ? '' : _platform,
      );
      setState(() => _items = List<dynamic>.from(res['items'] as List? ?? []));
    } catch (_) {
      setState(() => _items = []);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final c = LiquidColors(isDark);

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 100),
        children: [
          LiquidGlassCard(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            child: SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: _platforms.map((p) {
                  return Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: LiquidChip(
                      label: p,
                      active: _platform == p,
                      onTap: () {
                        setState(() => _platform = p);
                        _load();
                      },
                    ),
                  );
                }).toList(),
              ),
            ),
          ),
          const SizedBox(height: 14),
          if (_loading)
            const Padding(
              padding: EdgeInsets.all(32),
              child: Center(child: CircularProgressIndicator()),
            )
          else if (_items.isEmpty)
            const LiquidGlassCard(child: Text('暂无软件条目，下拉刷新试试'))
          else
            ..._items.map((raw) {
              final sw = Map<String, dynamic>.from(raw as Map);
              final latest = sw['latest_version'] as Map?;
              final slug = sw['slug']?.toString() ?? '';
              return Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: LiquidGlassCard(
                  onTap: () {
                    Navigator.of(context).push(
                      MaterialPageRoute(
                        builder: (_) => SoftwareDetailScreen(appState: widget.appState, slug: slug),
                      ),
                    );
                  },
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Container(
                            width: 44,
                            height: 44,
                            decoration: BoxDecoration(
                              borderRadius: BorderRadius.circular(14),
                              gradient: LinearGradient(colors: [c.accent, c.accent2]),
                            ),
                            alignment: Alignment.center,
                            child: Text(
                              (sw['name']?.toString() ?? 'S').substring(0, 1).toUpperCase(),
                              style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w800, fontSize: 18),
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  sw['name']?.toString() ?? '',
                                  style: TextStyle(fontSize: 16.5, fontWeight: FontWeight.w700, color: c.textPrimary),
                                ),
                                Text(
                                  latest != null ? '${latest['version']} · ${latest['platform']}' : (sw['license']?.toString() ?? ''),
                                  style: TextStyle(fontSize: 12.5, color: c.textMuted),
                                ),
                              ],
                            ),
                          ),
                          LiquidChip(label: '${sw['total_downloads'] ?? 0} 下载', active: true),
                        ],
                      ),
                      const SizedBox(height: 10),
                      Text(
                        sw['tagline']?.toString() ?? '',
                        style: TextStyle(fontSize: 13.5, color: c.textSecondary),
                      ),
                      if (latest != null && (latest['file_size'] as num? ?? 0) > 0) ...[
                        const SizedBox(height: 8),
                        Text(
                          '安装包体积: ${formatBytes(latest['file_size'] as num)}',
                          style: TextStyle(fontSize: 12, color: c.success, fontWeight: FontWeight.w600),
                        ),
                      ],
                    ],
                  ),
                ),
              );
            }),
        ],
      ),
    );
  }
}
