import 'package:dio/dio.dart';

import '../error/failure.dart';
import '../storage/token_storage.dart';

/// Envoltorio de Dio: agrega el token y traduce errores HTTP a [Failure].
class ApiClient {
  ApiClient({required this._dio, required TokenStorage tokens}) {
    _dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) async {
          final token = await tokens.read();
          if (token != null) options.headers['Authorization'] = 'Bearer $token';
          handler.next(options);
        },
      ),
    );
  }

  final Dio _dio;

  Future<Map<String, dynamic>> get(String path, {Map<String, dynamic>? query}) =>
      _send(() => _dio.get<Map<String, dynamic>>(path, queryParameters: query));

  Future<Map<String, dynamic>> post(String path, Object body) =>
      _send(() => _dio.post<Map<String, dynamic>>(path, data: body));

  Future<Map<String, dynamic>> put(String path, Object body) =>
      _send(() => _dio.put<Map<String, dynamic>>(path, data: body));

  Future<Map<String, dynamic>> patch(String path, Object body) =>
      _send(() => _dio.patch<Map<String, dynamic>>(path, data: body));

  Future<void> delete(String path) async {
    try {
      await _dio.delete<void>(path);
    } on DioException catch (e) {
      throw mapDioError(e);
    }
  }

  Future<Map<String, dynamic>> _send(Future<Response<Map<String, dynamic>>> Function() request) async {
    try {
      final response = await request();
      return response.data ?? const {};
    } on DioException catch (e) {
      throw mapDioError(e);
    }
  }
}

Failure mapDioError(DioException e) {
  switch (e.type) {
    case DioExceptionType.connectionError:
    case DioExceptionType.connectionTimeout:
    case DioExceptionType.sendTimeout:
    case DioExceptionType.receiveTimeout:
      return const NetworkFailure();
    default:
      break;
  }
  final status = e.response?.statusCode;
  final data = e.response?.data;
  final error = data is Map<String, dynamic> ? data['error'] : null;
  final message = error is Map<String, dynamic> ? error['message'] as String? : null;
  final code = error is Map<String, dynamic> ? error['code'] as String? : null;

  return switch (status) {
    401 => UnauthorizedFailure(message ?? 'Revisa tu correo y contraseña, o vuelve a iniciar sesión.'),
    404 => NotFoundFailure(message ?? 'No encontramos lo que buscabas.'),
    400 || 403 || 409 || 422 => BusinessFailure(
      message ?? 'Revisa los datos ingresados e intenta de nuevo.',
      code: code ?? 'HTTP_$status',
    ),
    null => const NetworkFailure(),
    _ => UnexpectedFailure(message ?? 'El sistema no respondió a tiempo. Intenta de nuevo en unos segundos.'),
  };
}
