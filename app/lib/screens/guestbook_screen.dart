import 'package:flutter/material.dart';
import '../state/app_state.dart';
import '../theme/liquid_theme.dart';
import '../widgets/liquid_glass.dart';

class GuestbookScreen extends StatefulWidget {
  final AppState appState;
  const GuestbookScreen({super.key, required this.appState});

  @override
  State<GuestbookScreen> createState() => _GuestbookScreenState();
}

class _GuestbookScreenState extends State<GuestbookScreen> {
  List<dynamic> _items = [];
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
      final list = await widget.appState.api.getComments('guestbook', 0);
      setState(() => _items = list);
    } catch (_) {
      setState(() => _items = []);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _submit() async {
    if (_nameCtrl.text.trim().isEmpty || _contentCtrl.text.trim().isEmpty) return;
    final messenger = ScaffoldMessenger.of(context);
    try {
      final res = await widget.appState.api.postComment(
        targetType: 'guestbook',
        targetId: 0,
        authorName: _nameCtrl.text.trim(),
        content: _contentCtrl.text.trim(),
      );
      _contentCtrl.clear();
      messenger.showSnackBar(
        SnackBar(content: Text(res['status'] == 'approved' ? '留言已发布' : '已提交，审核通过后展示')),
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

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 100),
        children: [
          LiquidGlassCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('写一条留言', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
                const SizedBox(height: 10),
                TextField(
                  controller: _nameCtrl,
                  decoration: InputDecoration(
                    hintText: '你的昵称',
                    filled: true,
                    fillColor: c.inputBg,
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
                  ),
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: _contentCtrl,
                  maxLines: 3,
                  decoration: InputDecoration(
                    hintText: '留言内容、软件建议或交流...',
                    filled: true,
                    fillColor: c.inputBg,
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
                  ),
                ),
                const SizedBox(height: 10),
                Align(
                  alignment: Alignment.centerRight,
                  child: LiquidButton(label: '发送留言', icon: Icons.send_rounded, primary: true, onPressed: _submit),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          if (_loading)
            const Center(child: CircularProgressIndicator())
          else
            ..._items.map((raw) {
              final item = Map<String, dynamic>.from(raw as Map);
              final reply = item['admin_reply']?.toString() ?? '';
              return Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: LiquidGlassCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Text(item['author_name']?.toString() ?? '',
                              style: const TextStyle(fontWeight: FontWeight.w700)),
                          const Spacer(),
                          Text((item['created_at']?.toString() ?? '').split('T').first,
                              style: TextStyle(fontSize: 12, color: c.textMuted)),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Text(item['content']?.toString() ?? ''),
                      if (reply.isNotEmpty) ...[
                        const SizedBox(height: 8),
                        Container(
                          width: double.infinity,
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(
                            color: c.accent.withValues(alpha: 0.14),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Text('站长回复：$reply', style: TextStyle(color: c.accent, fontSize: 13)),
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
