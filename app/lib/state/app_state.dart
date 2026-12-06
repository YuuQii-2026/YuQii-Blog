import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../services/api_client.dart';

class AppState extends ChangeNotifier {
  static const _kUrlKey = 'glassblog_server_url';
  static const _kTokenKey = 'glassblog_admin_token';
  static const _kThemeKey = 'glassblog_dark_mode';

  final ApiClient api = ApiClient(baseUrl: 'http://10.0.2.2:8080');
  bool isDark = false;
  Map<String, dynamic> site = {};
  Map<String, dynamic> stats = {};
  Map<String, dynamic>? adminUser;
  bool loadingSite = false;
  String? siteError;

  Future<void> init() async {
    final prefs = await SharedPreferences.getInstance();
    final savedUrl = prefs.getString(_kUrlKey) ?? 'http://10.0.2.2:8080';
    final savedToken = prefs.getString(_kTokenKey) ?? '';
    isDark = prefs.getBool(_kThemeKey) ?? false;
    api.updateConfig(newBaseUrl: savedUrl, newToken: savedToken);
    notifyListeners();

    await refreshSite();
    if (savedToken.isNotEmpty) {
      try {
        final res = await api.me();
        adminUser = Map<String, dynamic>.from(res['user'] as Map);
        notifyListeners();
      } catch (_) {
        await setAdminSession('', null);
      }
    }
  }

  Future<void> toggleTheme() async {
    isDark = !isDark;
    notifyListeners();
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool(_kThemeKey, isDark);
  }

  Future<void> setServerUrl(String url) async {
    api.updateConfig(newBaseUrl: url);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_kUrlKey, api.baseUrl);
    notifyListeners();
    await refreshSite();
  }

  Future<void> setAdminSession(String token, Map<String, dynamic>? user) async {
    api.updateConfig(newToken: token);
    adminUser = user;
    final prefs = await SharedPreferences.getInstance();
    if (token.isEmpty) {
      await prefs.remove(_kTokenKey);
    } else {
      await prefs.setString(_kTokenKey, token);
    }
    notifyListeners();
  }

  Future<void> refreshSite() async {
    loadingSite = true;
    siteError = null;
    notifyListeners();
    try {
      final res = await api.getSite();
      site = Map<String, dynamic>.from(res['site'] as Map? ?? {});
      stats = Map<String, dynamic>.from(res['stats'] as Map? ?? {});
    } catch (e) {
      siteError = '无法连接到服务器 ${api.baseUrl}，请在“更多 -> 服务器设置”中配置你的服务器地址';
    } finally {
      loadingSite = false;
      notifyListeners();
    }
  }
}
