import 'package:flutter/material.dart';
import 'package:flutter_markdown_plus/flutter_markdown_plus.dart';
import '../state/app_state.dart';
import '../theme/liquid_theme.dart';
import '../widgets/liquid_glass.dart';

class PostDetailScreen extends StatefulWidget {
  final AppState appState;
  final String slug;
  const PostDetailScreen({super.key, required this.appState, required this.slug});

  @override
  State<PostDetailScreen> createState() => _PostDetailScreenState();
}

class _PostDetailScreenState extends State<PostDetailScreen> {
  Map<String, dynamic>? _post;
  List<dynamic> _comments = [];
  bool _loading = true;
  final _nameCtrl = TextEditingController();
  final _contentCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final p = await widget.appState.api.getPost(widget.slug);
      final c = await widget.appState.api.getComments('post', (p['id'] as num).toInt());
      setState(() {
        _post = p;
        _comments = c;
      });
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _submitComment() async {
    if (_post == null || _nameCtrl.text.trim().isEmpty || _contentCtrl.text.trim().isEmpty) return;
    final messenger = ScaffoldMessenger.of(context);
    try {
      final res = await widget.appState.api.postComment(
        targetType: 'post',
        targetId: (_post!['id'] as num).toInt(),
        authorName: _nameCtrl.text.trim(),
        content: _contentCtrl.text.trim(),
      );
      _contentCtrl.clear();
      messenger.showSnackBar(
        SnackBar(
          content: Text(res['status'] == 'approved' ? '评论已发布' : '已提交，审核通过后显示'),
        ),
      );
      _load();
    } catch (e) {
      messenger.showSnackBar(SnackBar(content: Text('提交失败: $e')));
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
          title: Text(_post?['title']?.toString() ?? '文章详情'),
        ),
        body: _loading
            ? const Center(child: CircularProgressIndicator())
            : _post == null
                ? const Center(child: Text('文章不存在'))
                : ListView(
                    padding: const EdgeInsets.fromLTRB(16, 8, 16, 36),
                    children: [
                      LiquidGlassCard(
                        padding: const EdgeInsets.all(18),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              _post!['title']?.toString() ?? '',
                              style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800, color: c.textPrimary),
                            ),
                            const SizedBox(height: 8),
                            Text(
                              '${_post!['category']} · ${_post!['view_count']} 阅读',
                              style: TextStyle(fontSize: 12.5, color: c.textMuted),
                            ),
                            const Divider(height: 24),
                            MarkdownBody(
                              data: _post!['content']?.toString() ?? '',
                              selectable: true,
                              styleSheet: MarkdownStyleSheet.fromTheme(Theme.of(context)),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 16),
                      LiquidGlassCard(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('文章评论 (${_comments.length})',
                                style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
                            const SizedBox(height: 10),
                            TextField(
                              controller: _nameCtrl,
                              decoration: InputDecoration(
                                hintText: '你的昵称',
                                filled: true,
                                fillColor: c.inputBg,
                                border: OutlineInputBorder(
                                  borderRadius: BorderRadius.circular(14),
                                  borderSide: BorderSide.none,
                                ),
                              ),
                            ),
                            const SizedBox(height: 8),
                            TextField(
                              controller: _contentCtrl,
                              maxLines: 3,
                              decoration: InputDecoration(
                                hintText: '写下评论...',
                                filled: true,
                                fillColor: c.inputBg,
                                border: OutlineInputBorder(
                                  borderRadius: BorderRadius.circular(14),
                                  borderSide: BorderSide.none,
                                ),
                              ),
                            ),
                            const SizedBox(height: 10),
                            Align(
                              alignment: Alignment.centerRight,
                              child: LiquidButton(
                                label: '发表评论',
                                icon: Icons.send_rounded,
                                primary: true,
                                onPressed: _submitComment,
                              ),
                            ),
                            const SizedBox(height: 12),
                            ..._comments.map((raw) {
                              final item = Map<String, dynamic>.from(raw as Map);
                              final reply = item['admin_reply']?.toString() ?? '';
                              return Container(
                                margin: const EdgeInsets.only(bottom: 10),
                                padding: const EdgeInsets.all(12),
                                decoration: BoxDecoration(
                                  color: c.inputBg,
                                  borderRadius: BorderRadius.circular(14),
                                ),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(item['author_name']?.toString() ?? '',
                                        style: const TextStyle(fontWeight: FontWeight.w700)),
                                    const SizedBox(height: 4),
                                    Text(item['content']?.toString() ?? ''),
                                    if (reply.isNotEmpty) ...[
                                      const SizedBox(height: 6),
                                      Text('站长回复：$reply',
                                          style: TextStyle(color: c.accent, fontSize: 13)),
                                    ],
                                  ],
                                ),
                              );
                            }),
                          ],
                        ),
                      ),
                    ],
                  ),
      ),
    );
  }
}
