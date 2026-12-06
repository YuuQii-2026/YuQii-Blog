import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../state/app_state.dart';
import '../theme/liquid_theme.dart';
import '../widgets/liquid_glass.dart';
import 'admin_screen.dart';

class MoreScreen extends StatefulWidget {
  final AppState appState;
  const MoreScreen({super.key, required this.appState});

  @override
  State<MoreScreen> createState() => _MoreScreenState();
}

class _MoreScreenState extends State<MoreScreen> {
  late TextEditingController _urlCtrl;
  List<dynamic> _projects = [];
  List<dynamic> _links = [];
  String _healthStatus = '';

  @override
  void initState() {
    super.initState();
    _urlCtrl = TextEditingController(text: widget.appState.api.baseUrl);
    _loadExtras();
  }

  Future<void> _loadExtras() async {
    try {
      final p = await widget.appState.api.getProjects();
      final l = await widget.appState.api.getLinks();
      if (mounted) {
        setState(() {
          _projects = p;
          _links = l;
        });
      }
    } catch (_) {}
  }

  Future<void> _saveAndTestUrl() async {
    await widget.appState.setServerUrl(_urlCtrl.text);
    try {
      final h = await widget.appState.api.health();
      setState(() => _healthStatus = '连接成功 · 服务端内存 ${h['memory_mb']} MB');
      _loadExtras();
    } catch (e) {
      setState(() => _healthStatus = '连接失败: $e');
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final c = LiquidColors(isDark);

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 100),
      children: [
        LiquidGlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('服务器地址配置', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
              const SizedBox(height: 6),
              Text('填入你的 Windows 服务器地址（例如 http://1.2.3.4:8080 或域名）',
                  style: TextStyle(fontSize: 12.5, color: c.textMuted)),
              const SizedBox(height: 10),
              TextField(
                controller: _urlCtrl,
                decoration: InputDecoration(
                  filled: true,
                  fillColor: c.inputBg,
                  border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
                ),
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  LiquidButton(label: '保存并测试连接', icon: Icons.link_rounded, primary: true, onPressed: _saveAndTestUrl),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(_healthStatus, style: TextStyle(fontSize: 12, color: c.accent)),
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        LiquidGlassCard(
          onTap: () {
            Navigator.of(context).push(
              MaterialPageRoute(builder: (_) => AdminScreen(appState: widget.appState)),
            );
          },
          child: Row(
            children: [
              Icon(Icons.admin_panel_settings_rounded, color: c.accent, size: 28),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('站长快捷管理台', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
                    Text(
                      widget.appState.adminUser != null
                          ? '已登录: ${widget.appState.adminUser!['username']}'
                          : '审核留言、手机发布文章与上传软件',
                      style: TextStyle(fontSize: 12.5, color: c.textMuted),
                    ),
                  ],
                ),
              ),
              const Icon(Icons.chevron_right_rounded),
            ],
          ),
        ),
        if (_projects.isNotEmpty) ...[
          const SizedBox(height: 16),
          const Text('  独立作品', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
          const SizedBox(height: 8),
          ..._projects.map((raw) {
            final p = Map<String, dynamic>.from(raw as Map);
            return Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: LiquidGlassCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(p['name']?.toString() ?? '', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15.5)),
                    const SizedBox(height: 4),
                    Text(p['description']?.toString() ?? '', style: TextStyle(fontSize: 13, color: c.textSecondary)),
                  ],
                ),
              ),
            );
          }),
        ],
        if (_links.isNotEmpty) ...[
          const SizedBox(height: 12),
          const Text('  友情链接', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
          const SizedBox(height: 8),
          ..._links.map((raw) {
            final l = Map<String, dynamic>.from(raw as Map);
            final urlStr = l['url']?.toString() ?? '';
            return Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: LiquidGlassCard(
                onTap: () async {
                  final u = Uri.tryParse(urlStr.startsWith('http') ? urlStr : '${widget.appState.api.baseUrl}$urlStr');
                  if (u != null) await launchUrl(u, mode: LaunchMode.externalApplication);
                },
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(l['name']?.toString() ?? '', style: const TextStyle(fontWeight: FontWeight.w700)),
                          Text(l['description']?.toString() ?? urlStr,
                              style: TextStyle(fontSize: 12.5, color: c.textMuted)),
                        ],
                      ),
                    ),
                    const Icon(Icons.open_in_new_rounded, size: 18),
                  ],
                ),
              ),
            );
          }),
        ],
      ],
    );
  }
}
