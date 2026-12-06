import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_markdown_plus/flutter_markdown_plus.dart';
import 'package:path_provider/path_provider.dart';
import 'package:url_launcher/url_launcher.dart';
import '../services/api_client.dart';
import '../state/app_state.dart';
import '../theme/liquid_theme.dart';
import '../widgets/liquid_glass.dart';

class SoftwareDetailScreen extends StatefulWidget {
  final AppState appState;
  final String slug;
  const SoftwareDetailScreen({super.key, required this.appState, required this.slug});

  @override
  State<SoftwareDetailScreen> createState() => _SoftwareDetailScreenState();
}

class _SoftwareDetailScreenState extends State<SoftwareDetailScreen> {
  Map<String, dynamic>? _sw;
  Map<String, dynamic>? _selectedVersion;
  bool _loading = true;
  double? _downloadProgress;
  String? _downloadResult;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final sw = await widget.appState.api.getSoftware(widget.slug);
      final vers = List<dynamic>.from(sw['versions'] as List? ?? []);
      setState(() {
        _sw = sw;
        _selectedVersion = vers.isNotEmpty ? Map<String, dynamic>.from(vers.first as Map) : null;
      });
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _startDownload(Map<String, dynamic> ver) async {
    final vid = (ver['id'] as num).toInt();
    final fname = (ver['file_name']?.toString().isNotEmpty == true)
        ? ver['file_name'].toString()
        : 'download_$vid.bin';
    final expectedSha = ver['sha256']?.toString() ?? '';

    final dir = await getExternalStorageDirectory() ?? await getApplicationDocumentsDirectory();
    final savePath = '${dir.path}${Platform.pathSeparator}$fname';

    setState(() {
      _downloadProgress = 0;
      _downloadResult = '准备下载...';
    });

    try {
      final actualSha = await widget.appState.api.downloadVersionFile(
        versionId: vid,
        savePath: savePath,
        onProgress: (rec, tot) {
          if (!mounted) return;
          setState(() {
            _downloadProgress = tot > 0 ? rec / tot : null;
            _downloadResult = '已下载 ${formatBytes(rec)}${tot > 0 ? ' / ${formatBytes(tot)}' : ''}';
          });
        },
      );
      final matched = expectedSha.isEmpty || expectedSha.toLowerCase() == actualSha.toLowerCase();
      setState(() {
        _downloadProgress = 1.0;
        _downloadResult = matched
            ? '下载完成并校验 SHA-256 通过\n保存位置: $savePath'
            : '下载完成但 SHA-256 不一致！实际: $actualSha';
      });
    } catch (e) {
      setState(() {
        _downloadProgress = null;
        _downloadResult = '下载失败: $e';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final c = LiquidColors(isDark);
    final versions = List<dynamic>.from(_sw?['versions'] as List? ?? []);

    return LiquidBackdrop(
      child: Scaffold(
        backgroundColor: Colors.transparent,
        appBar: AppBar(
          backgroundColor: Colors.transparent,
          elevation: 0,
          title: Text(_sw?['name']?.toString() ?? '软件详情'),
        ),
        body: _loading
            ? const Center(child: CircularProgressIndicator())
            : _sw == null
                ? const Center(child: Text('软件不存在'))
                : ListView(
                    padding: const EdgeInsets.fromLTRB(16, 8, 16, 36),
                    children: [
                      LiquidGlassCard(
                        padding: const EdgeInsets.all(18),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              _sw!['name']?.toString() ?? '',
                              style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800, color: c.textPrimary),
                            ),
                            const SizedBox(height: 6),
                            Text(_sw!['tagline']?.toString() ?? '', style: TextStyle(color: c.textSecondary)),
                            const SizedBox(height: 12),
                            if (versions.isNotEmpty) ...[
                              Wrap(
                                spacing: 8,
                                runSpacing: 8,
                                children: versions.map((raw) {
                                  final v = Map<String, dynamic>.from(raw as Map);
                                  final isSel = _selectedVersion?['id'] == v['id'];
                                  return LiquidChip(
                                    label: '${v['version']} (${v['platform']})',
                                    active: isSel,
                                    onTap: () => setState(() => _selectedVersion = v),
                                  );
                                }).toList(),
                              ),
                              const SizedBox(height: 14),
                            ],
                            if (_selectedVersion != null) ...[
                              if ((_selectedVersion!['file_path']?.toString() ?? '').isNotEmpty)
                                SizedBox(
                                  width: double.infinity,
                                  child: LiquidButton(
                                    label: '直链下载 (${formatBytes(_selectedVersion!['file_size'] as num? ?? 0)})',
                                    icon: Icons.download_rounded,
                                    primary: true,
                                    onPressed: () => _startDownload(_selectedVersion!),
                                  ),
                                ),
                              if (_downloadProgress != null) ...[
                                const SizedBox(height: 10),
                                LinearProgressIndicator(value: _downloadProgress),
                              ],
                              if (_downloadResult != null) ...[
                                const SizedBox(height: 8),
                                Text(_downloadResult!, style: TextStyle(fontSize: 12.5, color: c.success)),
                              ],
                              if ((_selectedVersion!['sha256']?.toString() ?? '').isNotEmpty) ...[
                                const SizedBox(height: 12),
                                GestureDetector(
                                  onTap: () {
                                    Clipboard.setData(ClipboardData(text: _selectedVersion!['sha256'].toString()));
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      const SnackBar(content: Text('已复制 SHA-256 校验码')),
                                    );
                                  },
                                  child: Container(
                                    padding: const EdgeInsets.all(10),
                                    decoration: BoxDecoration(
                                      color: c.inputBg,
                                      borderRadius: BorderRadius.circular(12),
                                    ),
                                    child: Text(
                                      'SHA-256 (点按复制):\n${_selectedVersion!['sha256']}',
                                      style: const TextStyle(fontFamily: 'monospace', fontSize: 11.5),
                                    ),
                                  ),
                                ),
                              ],
                              const SizedBox(height: 10),
                              ...List<dynamic>.from(_selectedVersion!['external_links'] as List? ?? []).map((rawExt) {
                                final ext = Map<String, dynamic>.from(rawExt as Map);
                                final urlStr = ext['url']?.toString() ?? '';
                                final code = ext['code']?.toString() ?? '';
                                return Padding(
                                  padding: const EdgeInsets.only(bottom: 8),
                                  child: LiquidButton(
                                    label: code.isNotEmpty
                                        ? '${ext['label'] ?? '镜像'} (提取码: $code)'
                                        : (ext['label']?.toString() ?? '外部镜像下载'),
                                    icon: Icons.open_in_new_rounded,
                                    onPressed: () async {
                                      if (code.isNotEmpty) {
                                        await Clipboard.setData(ClipboardData(text: code));
                                      }
                                      widget.appState.api.hitExternal((_selectedVersion!['id'] as num).toInt());
                                      final uri = Uri.tryParse(urlStr);
                                      if (uri != null) await launchUrl(uri, mode: LaunchMode.externalApplication);
                                    },
                                  ),
                                );
                              }),
                              if ((_selectedVersion!['changelog']?.toString() ?? '').isNotEmpty) ...[
                                const Divider(height: 24),
                                Text('更新日志', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: c.textPrimary)),
                                const SizedBox(height: 6),
                                MarkdownBody(data: _selectedVersion!['changelog'].toString()),
                              ],
                            ],
                            if ((_sw!['description']?.toString() ?? '').isNotEmpty) ...[
                              const Divider(height: 24),
                              Text('软件说明', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: c.textPrimary)),
                              const SizedBox(height: 6),
                              MarkdownBody(data: _sw!['description'].toString()),
                            ],
                          ],
                        ),
                      ),
                    ],
                  ),
      ),
    );
  }
}
