import 'dart:io';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import '../services/api_client.dart';
import '../state/app_state.dart';
import '../theme/liquid_theme.dart';
import '../widgets/liquid_glass.dart';

class AdminScreen extends StatefulWidget {
  final AppState appState;
  const AdminScreen({super.key, required this.appState});

  @override
  State<AdminScreen> createState() => _AdminScreenState();
}

class _AdminScreenState extends State<AdminScreen> {
  final _userCtrl = TextEditingController(text: 'admin');
  final _passCtrl = TextEditingController();
  int _subTab = 0;

  Map<String, dynamic> _stats = {};
  List<dynamic> _comments = [];
  List<dynamic> _posts = [];
  List<dynamic> _software = [];

  // Quick post
  final _postTitleCtrl = TextEditingController();
  final _postCatCtrl = TextEditingController(text: '随笔');
  final _postBodyCtrl = TextEditingController();

  // Quick version upload
  int? _selectedSwId;
  final _verCtrl = TextEditingController(text: 'v1.0.0');
  final _verPlatCtrl = TextEditingController(text: 'Android APK');
  final _verLogCtrl = TextEditingController();
  final _verExtUrlCtrl = TextEditingController();
  Map<String, dynamic>? _uploadedFile;
  double? _uploadPct;

  @override
  void initState() {
    super.initState();
    if (widget.appState.adminUser != null) _loadAll();
  }

  Future<void> _loadAll() async {
    try {
      final st = await widget.appState.api.getAdminStats();
      final cm = await widget.appState.api.getAdminComments(status: 'pending');
      final ps = await widget.appState.api.getAdminPosts();
      final sw = await widget.appState.api.getAdminSoftware();
      if (!mounted) return;
      setState(() {
        _stats = st;
        _comments = cm;
        _posts = ps;
        _software = sw;
        if (_selectedSwId == null && sw.isNotEmpty) {
          _selectedSwId = ((sw.first as Map)['id'] as num).toInt();
        }
      });
    } catch (_) {}
  }

  Future<void> _login() async {
    final messenger = ScaffoldMessenger.of(context);
    try {
      final res = await widget.appState.api.login(_userCtrl.text.trim(), _passCtrl.text);
      await widget.appState.setAdminSession(
        res['token'].toString(),
        Map<String, dynamic>.from(res['user'] as Map),
      );
      _passCtrl.clear();
      _loadAll();
    } catch (e) {
      messenger.showSnackBar(SnackBar(content: Text('登录失败: $e')));
    }
  }

  Future<void> _pickAndUpload() async {
    final result = await FilePicker.platform.pickFiles();
    if (result == null || result.files.single.path == null) return;
    final picked = result.files.single;
    final file = File(picked.path!);

    setState(() => _uploadPct = 0);
    try {
      final uploaded = await widget.appState.api.uploadRawFile(
        file: file,
        fileName: picked.name,
        kind: 'software',
        onProgress: (sent, total) {
          if (mounted && total > 0) setState(() => _uploadPct = sent / total);
        },
      );
      if (mounted) {
        setState(() {
          _uploadedFile = uploaded;
          _uploadPct = null;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() => _uploadPct = null);
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('上传失败: $e')));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final c = LiquidColors(isDark);

    return LiquidBackdrop(
      child: Scaffold(
        backgroundColor: Colors.transparent,
        appBar: AppBar(
          backgroundColor: Colors.transparent,
          elevation: 0,
          title: const Text('站长控制台'),
          actions: [
            if (widget.appState.adminUser != null)
              IconButton(
                onPressed: () async {
                  await widget.appState.setAdminSession('', null);
                  setState(() {});
                },
                icon: const Icon(Icons.logout_rounded),
              ),
          ],
        ),
        body: widget.appState.adminUser == null
            ? ListView(
                padding: const EdgeInsets.all(20),
                children: [
                  LiquidGlassCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        const Text('管理员登录', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
                        const SizedBox(height: 12),
                        TextField(
                          controller: _userCtrl,
                          decoration: InputDecoration(
                            hintText: '用户名',
                            filled: true,
                            fillColor: c.inputBg,
                            border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
                          ),
                        ),
                        const SizedBox(height: 10),
                        TextField(
                          controller: _passCtrl,
                          obscureText: true,
                          decoration: InputDecoration(
                            hintText: '密码',
                            filled: true,
                            fillColor: c.inputBg,
                            border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
                          ),
                        ),
                        const SizedBox(height: 14),
                        LiquidButton(label: '登录', icon: Icons.login_rounded, primary: true, onPressed: _login),
                      ],
                    ),
                  ),
                ],
              )
            : RefreshIndicator(
                onRefresh: _loadAll,
                child: ListView(
                  padding: const EdgeInsets.fromLTRB(16, 8, 16, 36),
                  children: [
                    SingleChildScrollView(
                      scrollDirection: Axis.horizontal,
                      child: Row(
                        children: [
                          for (final entry in [(0, '概览'), (1, '审核 (${_comments.length})'), (2, '写文章'), (3, '传软件')])
                            Padding(
                              padding: const EdgeInsets.only(right: 8),
                              child: LiquidChip(
                                label: entry.$2,
                                active: _subTab == entry.$1,
                                onTap: () => setState(() => _subTab = entry.$1),
                              ),
                            ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 14),
                    if (_subTab == 0)
                      LiquidGlassCard(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('服务端状态', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16, color: c.textPrimary)),
                            const SizedBox(height: 10),
                            Text('C++ 内存占用: ${_stats['memory_mb'] ?? 0} MB'),
                            Text('运行时长: ${_stats['uptime_sec'] ?? 0} 秒'),
                            Text('文章数: ${_stats['posts_published'] ?? 0} / 软件数: ${_stats['software_total'] ?? 0}'),
                            Text('累计下载: ${_stats['total_downloads'] ?? 0} / 待审评论: ${_stats['pending_comments'] ?? 0}'),
                          ],
                        ),
                      ),
                    if (_subTab == 1) ...[
                      if (_comments.isEmpty)
                        const LiquidGlassCard(child: Text('暂无待审核评论')),
                      ..._comments.map((raw) {
                        final cm = Map<String, dynamic>.from(raw as Map);
                        final cid = (cm['id'] as num).toInt();
                        return Padding(
                          padding: const EdgeInsets.only(bottom: 10),
                          child: LiquidGlassCard(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text('${cm['author_name']} (${cm['target_type']})',
                                    style: const TextStyle(fontWeight: FontWeight.w700)),
                                const SizedBox(height: 4),
                                Text(cm['content']?.toString() ?? ''),
                                const SizedBox(height: 10),
                                Row(
                                  children: [
                                    LiquidButton(
                                      label: '通过',
                                      primary: true,
                                      onPressed: () async {
                                        await widget.appState.api.updateComment(cid, status: 'approved');
                                        _loadAll();
                                      },
                                    ),
                                    const SizedBox(width: 8),
                                    LiquidButton(
                                      label: '拒绝',
                                      onPressed: () async {
                                        await widget.appState.api.updateComment(cid, status: 'rejected');
                                        _loadAll();
                                      },
                                    ),
                                    const SizedBox(width: 8),
                                    LiquidButton(
                                      label: '删除',
                                      danger: true,
                                      onPressed: () async {
                                        await widget.appState.api.deleteComment(cid);
                                        _loadAll();
                                      },
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                        );
                      }),
                    ],
                    if (_subTab == 2) ...[
                      LiquidGlassCard(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            const Text('快速发布文章', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
                            const SizedBox(height: 10),
                            TextField(
                              controller: _postTitleCtrl,
                              decoration: InputDecoration(
                                hintText: '文章标题',
                                filled: true,
                                fillColor: c.inputBg,
                                border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
                              ),
                            ),
                            const SizedBox(height: 8),
                            TextField(
                              controller: _postCatCtrl,
                              decoration: InputDecoration(
                                hintText: '分类',
                                filled: true,
                                fillColor: c.inputBg,
                                border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
                              ),
                            ),
                            const SizedBox(height: 8),
                            TextField(
                              controller: _postBodyCtrl,
                              maxLines: 6,
                              decoration: InputDecoration(
                                hintText: 'Markdown 正文...',
                                filled: true,
                                fillColor: c.inputBg,
                                border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
                              ),
                            ),
                            const SizedBox(height: 10),
                            LiquidButton(
                              label: '发布文章',
                              icon: Icons.publish_rounded,
                              primary: true,
                              onPressed: () async {
                                if (_postTitleCtrl.text.trim().isEmpty) return;
                                final messenger = ScaffoldMessenger.of(context);
                                await widget.appState.api.createPost({
                                  'title': _postTitleCtrl.text.trim(),
                                  'category': _postCatCtrl.text.trim(),
                                  'summary': _postBodyCtrl.text.trim().split('\n').first,
                                  'content': _postBodyCtrl.text,
                                  'is_published': true,
                                });
                                _postTitleCtrl.clear();
                                _postBodyCtrl.clear();
                                messenger.showSnackBar(const SnackBar(content: Text('文章发布成功')));
                                _loadAll();
                              },
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 12),
                      ..._posts.map((raw) {
                        final p = Map<String, dynamic>.from(raw as Map);
                        return Padding(
                          padding: const EdgeInsets.only(bottom: 8),
                          child: LiquidGlassCard(
                            child: Row(
                              children: [
                                Expanded(child: Text(p['title']?.toString() ?? '', style: const TextStyle(fontWeight: FontWeight.w600))),
                                IconButton(
                                  onPressed: () async {
                                    await widget.appState.api.deletePost((p['id'] as num).toInt());
                                    _loadAll();
                                  },
                                  icon: Icon(Icons.delete_outline, color: c.danger),
                                ),
                              ],
                            ),
                          ),
                        );
                      }),
                    ],
                    if (_subTab == 3)
                      LiquidGlassCard(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            const Text('上传软件新版本', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
                            const SizedBox(height: 10),
                            if (_software.isNotEmpty)
                              DropdownButtonFormField<int>(
                                initialValue: _selectedSwId,
                                decoration: InputDecoration(
                                  filled: true,
                                  fillColor: c.inputBg,
                                  border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
                                ),
                                items: _software.map((raw) {
                                  final s = Map<String, dynamic>.from(raw as Map);
                                  return DropdownMenuItem<int>(
                                    value: (s['id'] as num).toInt(),
                                    child: Text(s['name']?.toString() ?? ''),
                                  );
                                }).toList(),
                                onChanged: (v) => setState(() => _selectedSwId = v),
                              ),
                            const SizedBox(height: 8),
                            TextField(
                              controller: _verCtrl,
                              decoration: InputDecoration(
                                hintText: '版本号 (如 v1.1.0)',
                                filled: true,
                                fillColor: c.inputBg,
                                border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
                              ),
                            ),
                            const SizedBox(height: 8),
                            TextField(
                              controller: _verPlatCtrl,
                              decoration: InputDecoration(
                                hintText: '平台 (如 Android APK)',
                                filled: true,
                                fillColor: c.inputBg,
                                border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
                              ),
                            ),
                            const SizedBox(height: 8),
                            LiquidButton(
                              label: _uploadedFile != null
                                  ? '已上传: ${_uploadedFile!['file_name']} (${formatBytes(_uploadedFile!['file_size'] as num)})'
                                  : '选择本地安装包流式上传',
                              icon: Icons.upload_file_rounded,
                              onPressed: _pickAndUpload,
                            ),
                            if (_uploadPct != null) ...[
                              const SizedBox(height: 8),
                              LinearProgressIndicator(value: _uploadPct),
                            ],
                            const SizedBox(height: 8),
                            TextField(
                              controller: _verExtUrlCtrl,
                              decoration: InputDecoration(
                                hintText: '外部镜像链接（选填）',
                                filled: true,
                                fillColor: c.inputBg,
                                border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
                              ),
                            ),
                            const SizedBox(height: 8),
                            TextField(
                              controller: _verLogCtrl,
                              maxLines: 3,
                              decoration: InputDecoration(
                                hintText: '更新日志',
                                filled: true,
                                fillColor: c.inputBg,
                                border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
                              ),
                            ),
                            const SizedBox(height: 10),
                            LiquidButton(
                              label: '发布新版本',
                              icon: Icons.rocket_launch_rounded,
                              primary: true,
                              onPressed: _selectedSwId == null
                                  ? null
                                  : () async {
                                      final messenger = ScaffoldMessenger.of(context);
                                      await widget.appState.api.createVersion(_selectedSwId!, {
                                        'version': _verCtrl.text.trim(),
                                        'platform': _verPlatCtrl.text.trim(),
                                        'changelog': _verLogCtrl.text,
                                        'file_path': _uploadedFile?['file_path'] ?? '',
                                        'file_name': _uploadedFile?['file_name'] ?? '',
                                        'file_size': _uploadedFile?['file_size'] ?? 0,
                                        'sha256': _uploadedFile?['sha256'] ?? '',
                                        'external_links': _verExtUrlCtrl.text.trim().isNotEmpty
                                            ? [
                                                {'label': '镜像下载', 'url': _verExtUrlCtrl.text.trim(), 'code': ''}
                                              ]
                                            : [],
                                        'is_latest': true,
                                      });
                                      setState(() => _uploadedFile = null);
                                      _verLogCtrl.clear();
                                      _verExtUrlCtrl.clear();
                                      messenger.showSnackBar(const SnackBar(content: Text('版本发布成功')));
                                      _loadAll();
                                    },
                            ),
                          ],
                        ),
                      ),
                  ],
                ),
              ),
      ),
    );
  }
}
