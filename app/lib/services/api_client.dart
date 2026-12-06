import 'dart:io';
import 'package:crypto/crypto.dart';
import 'package:dio/dio.dart';

class ApiClient {
  late Dio _dio;
  String baseUrl;
  String token;

  ApiClient({required this.baseUrl, this.token = ''}) {
    _dio = Dio(BaseOptions(
      baseUrl: normalizeBaseUrl(baseUrl),
      connectTimeout: const Duration(seconds: 12),
      receiveTimeout: const Duration(seconds: 60),
      sendTimeout: const Duration(minutes: 10),
    ));
  }

  static String normalizeBaseUrl(String raw) {
    var u = raw.trim();
    if (u.endsWith('/')) u = u.substring(0, u.length - 1);
    return u;
  }

  void updateConfig({String? newBaseUrl, String? newToken}) {
    if (newBaseUrl != null) {
      baseUrl = normalizeBaseUrl(newBaseUrl);
      _dio.options.baseUrl = baseUrl;
    }
    if (newToken != null) {
      token = newToken;
    }
  }

  Options _authOptions([Options? extra]) {
    final headers = <String, dynamic>{};
    if (extra?.headers != null) headers.addAll(extra!.headers!);
    if (token.isNotEmpty) headers['Authorization'] = 'Bearer $token';
    return (extra ?? Options()).copyWith(headers: headers);
  }

  Future<Map<String, dynamic>> health() async {
    final r = await _dio.get('/api/health');
    return Map<String, dynamic>.from(r.data as Map);
  }

  Future<Map<String, dynamic>> getSite() async {
    final r = await _dio.get('/api/site');
    return Map<String, dynamic>.from(r.data as Map);
  }

  Future<Map<String, dynamic>> getPosts({String category = '', String q = '', int page = 1}) async {
    final r = await _dio.get('/api/posts', queryParameters: {
      if (category.isNotEmpty) 'category': category,
      if (q.isNotEmpty) 'q': q,
      'page': page,
      'page_size': 20,
    });
    return Map<String, dynamic>.from(r.data as Map);
  }

  Future<Map<String, dynamic>> getPost(String slug) async {
    final r = await _dio.get('/api/posts/${Uri.encodeComponent(slug)}');
    return Map<String, dynamic>.from(r.data as Map);
  }

  Future<Map<String, dynamic>> getSoftwareList({String platform = '', String q = ''}) async {
    final r = await _dio.get('/api/software', queryParameters: {
      if (platform.isNotEmpty) 'platform': platform,
      if (q.isNotEmpty) 'q': q,
      'page_size': 40,
    });
    return Map<String, dynamic>.from(r.data as Map);
  }

  Future<Map<String, dynamic>> getSoftware(String slug) async {
    final r = await _dio.get('/api/software/${Uri.encodeComponent(slug)}');
    return Map<String, dynamic>.from(r.data as Map);
  }

  Future<void> hitExternal(int versionId) async {
    await _dio.post('/api/software/version/$versionId/external-hit');
  }

  Future<List<dynamic>> getComments(String targetType, int targetId) async {
    final r = await _dio.get('/api/comments', queryParameters: {
      'target_type': targetType,
      'target_id': targetId,
      'page_size': 50,
    });
    return List<dynamic>.from((r.data as Map)['items'] as List);
  }

  Future<Map<String, dynamic>> postComment({
    required String targetType,
    required int targetId,
    required String authorName,
    required String content,
    String authorEmail = '',
  }) async {
    final r = await _dio.post('/api/comments', data: {
      'target_type': targetType,
      'target_id': targetId,
      'author_name': authorName,
      'author_email': authorEmail,
      'content': content,
    });
    return Map<String, dynamic>.from(r.data as Map);
  }

  Future<List<dynamic>> getProjects() async {
    final r = await _dio.get('/api/projects');
    return List<dynamic>.from((r.data as Map)['items'] as List);
  }

  Future<List<dynamic>> getLinks() async {
    final r = await _dio.get('/api/links');
    return List<dynamic>.from((r.data as Map)['items'] as List);
  }

  Future<String> downloadVersionFile({
    required int versionId,
    required String savePath,
    required void Function(int received, int total) onProgress,
  }) async {
    await _dio.download(
      '/downloads/version/$versionId',
      savePath,
      onReceiveProgress: onProgress,
    );
    final file = File(savePath);
    final digest = await sha256.bind(file.openRead()).first;
    return digest.toString();
  }

  // Admin endpoints
  Future<Map<String, dynamic>> login(String username, String password) async {
    final r = await _dio.post('/api/auth/login', data: {
      'username': username,
      'password': password,
    });
    return Map<String, dynamic>.from(r.data as Map);
  }

  Future<Map<String, dynamic>> me() async {
    final r = await _dio.get('/api/auth/me', options: _authOptions());
    return Map<String, dynamic>.from(r.data as Map);
  }

  Future<Map<String, dynamic>> getAdminStats() async {
    final r = await _dio.get('/api/admin/stats', options: _authOptions());
    return Map<String, dynamic>.from(r.data as Map);
  }

  Future<List<dynamic>> getAdminComments({String status = 'pending'}) async {
    final r = await _dio.get(
      '/api/admin/comments',
      queryParameters: {'status': status, 'page_size': 60},
      options: _authOptions(),
    );
    return List<dynamic>.from((r.data as Map)['items'] as List);
  }

  Future<void> updateComment(int id, {required String status, String? reply}) async {
    await _dio.put(
      '/api/admin/comments/$id',
      data: {
        'status': status,
        'admin_reply': ?reply,
      },
      options: _authOptions(),
    );
  }

  Future<void> deleteComment(int id) async {
    await _dio.delete('/api/admin/comments/$id', options: _authOptions());
  }

  Future<List<dynamic>> getAdminPosts() async {
    final r = await _dio.get('/api/admin/posts', queryParameters: {'page_size': 60}, options: _authOptions());
    return List<dynamic>.from((r.data as Map)['items'] as List);
  }

  Future<void> createPost(Map<String, dynamic> body) async {
    await _dio.post('/api/admin/posts', data: body, options: _authOptions());
  }

  Future<void> deletePost(int id) async {
    await _dio.delete('/api/admin/posts/$id', options: _authOptions());
  }

  Future<List<dynamic>> getAdminSoftware() async {
    final r = await _dio.get('/api/admin/software', queryParameters: {'page_size': 60}, options: _authOptions());
    return List<dynamic>.from((r.data as Map)['items'] as List);
  }

  Future<Map<String, dynamic>> createSoftware(Map<String, dynamic> body) async {
    final r = await _dio.post('/api/admin/software', data: body, options: _authOptions());
    return Map<String, dynamic>.from(r.data as Map);
  }

  Future<Map<String, dynamic>> uploadRawFile({
    required File file,
    required String fileName,
    String kind = 'software',
    required void Function(int sent, int total) onProgress,
  }) async {
    final length = await file.length();
    final r = await _dio.post(
      '/api/admin/upload/raw',
      queryParameters: {'kind': kind, 'filename': fileName},
      data: file.openRead(),
      options: _authOptions(Options(
        headers: {
          Headers.contentLengthHeader: length,
          Headers.contentTypeHeader: 'application/octet-stream',
        },
      )),
      onSendProgress: onProgress,
    );
    return Map<String, dynamic>.from(r.data as Map);
  }

  Future<void> createVersion(int softwareId, Map<String, dynamic> body) async {
    await _dio.post('/api/admin/software/$softwareId/versions', data: body, options: _authOptions());
  }
}

String formatBytes(num bytes) {
  if (bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  double v = bytes.toDouble();
  int idx = 0;
  while (v >= 1024 && idx < units.length - 1) {
    v /= 1024;
    idx++;
  }
  return '${v.toStringAsFixed(idx == 0 ? 0 : 2)} ${units[idx]}';
}
