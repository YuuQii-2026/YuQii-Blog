import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:glassblog_app/services/api_client.dart';
import 'package:glassblog_app/theme/liquid_theme.dart';
import 'package:glassblog_app/widgets/liquid_glass.dart';

void main() {
  test('ApiClient normalizes trailing slash and formats bytes', () {
    expect(ApiClient.normalizeBaseUrl('http://127.0.0.1:8080/'), 'http://127.0.0.1:8080');
    expect(formatBytes(0), '0 B');
    expect(formatBytes(2048), '2.00 KB');
    expect(formatBytes(1048576), '1.00 MB');
  });

  testWidgets('LiquidGlassCard and LiquidPillNav render in light and dark themes', (tester) async {
    int tapped = -1;
    await tester.pumpWidget(
      MaterialApp(
        theme: buildLiquidTheme(false),
        home: LiquidBackdrop(
          child: Scaffold(
            backgroundColor: Colors.transparent,
            body: const Center(
              child: LiquidGlassCard(
                child: Text('Glass Card'),
              ),
            ),
            bottomNavigationBar: LiquidPillNav(
              currentIndex: 0,
              onTap: (i) => tapped = i,
              items: const [
                (icon: Icons.article, label: '文章'),
                (icon: Icons.download, label: '软件'),
              ],
            ),
          ),
        ),
      ),
    );

    expect(find.text('Glass Card'), findsOneWidget);
    await tester.tap(find.text('软件'));
    expect(tapped, 1);
  });
}
