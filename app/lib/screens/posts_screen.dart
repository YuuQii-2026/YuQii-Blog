import 'package:flutter/material.dart';
import '../state/app_state.dart';
import '../theme/liquid_theme.dart';
import '../widgets/liquid_glass.dart';
import 'post_detail_screen.dart';

class PostsScreen extends StatefulWidget {
  final AppState appState;
  const PostsScreen({super.key, required this.appState});

  @override
  State<PostsScreen> createState() => _PostsScreenState();
}

class _PostsScreenState extends State<PostsScreen> {
  final TextEditingController _searchCtrl = TextEditingController();
  List<dynamic> _posts = [];
  List<dynamic> _categories = [];
  String _selectedCategory = '';
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await widget.appState.api.getPosts(
        category: _selectedCategory,
        q: _searchCtrl.text.trim(),
      );
      setState(() {
        _posts = List<dynamic>.from(res['items'] as List? ?? []);
        _categories = List<dynamic>.from(res['categories'] as List? ?? []);
      });
    } catch (e) {
      setState(() => _error = '加载文章失败，请确认服务器地址是否正确 (${widget.appState.api.baseUrl})');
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
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _searchCtrl,
                        decoration: InputDecoration(
                          hintText: '搜索文章标题或内容...',
                          isDense: true,
                          filled: true,
                          fillColor: c.inputBg,
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(14),
                            borderSide: BorderSide.none,
                          ),
                        ),
                        onSubmitted: (_) => _load(),
                      ),
                    ),
                    const SizedBox(width: 8),
                    LiquidButton(label: '搜索', icon: Icons.search, onPressed: _load),
                  ],
                ),
                if (_categories.isNotEmpty) ...[
                  const SizedBox(height: 12),
                  SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: Row(
                      children: [
                        LiquidChip(
                          label: '全部',
                          active: _selectedCategory.isEmpty,
                          onTap: () {
                            setState(() => _selectedCategory = '');
                            _load();
                          },
                        ),
                        ..._categories.map((cat) {
                          final m = Map<String, dynamic>.from(cat as Map);
                          final name = m['name']?.toString() ?? '';
                          return Padding(
                            padding: const EdgeInsets.only(left: 8),
                            child: LiquidChip(
                              label: '$name (${m['count']})',
                              active: _selectedCategory == name,
                              onTap: () {
                                setState(() => _selectedCategory = name);
                                _load();
                              },
                            ),
                          );
                        }),
                      ],
                    ),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 14),
          if (_loading)
            const Padding(
              padding: EdgeInsets.all(32),
              child: Center(child: CircularProgressIndicator()),
            )
          else if (_error != null)
            LiquidGlassCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(_error!, style: TextStyle(color: c.danger)),
                  const SizedBox(height: 10),
                  LiquidButton(label: '重试', onPressed: _load),
                ],
              ),
            )
          else if (_posts.isEmpty)
            const LiquidGlassCard(child: Text('暂无匹配文章'))
          else
            ..._posts.map((raw) {
              final p = Map<String, dynamic>.from(raw as Map);
              final slug = p['slug']?.toString() ?? '';
              final pub = (p['published_at']?.toString() ?? '');
              final dateStr = pub.length >= 10 ? pub.substring(0, 10) : pub;
              return Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: LiquidGlassCard(
                  onTap: () {
                    Navigator.of(context).push(
                      MaterialPageRoute(
                        builder: (_) => PostDetailScreen(appState: widget.appState, slug: slug),
                      ),
                    );
                  },
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          LiquidChip(label: p['category']?.toString() ?? '随笔', active: true),
                          if (p['is_pinned'] == true) ...[
                            const SizedBox(width: 6),
                            const LiquidChip(label: '置顶'),
                          ],
                          const Spacer(),
                          Text(
                            '${p['view_count'] ?? 0} 阅读 · $dateStr',
                            style: TextStyle(fontSize: 12, color: c.textMuted),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      Text(
                        p['title']?.toString() ?? '',
                        style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700, color: c.textPrimary),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        p['summary']?.toString() ?? '',
                        maxLines: 3,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(fontSize: 13.5, color: c.textSecondary, height: 1.5),
                      ),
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
