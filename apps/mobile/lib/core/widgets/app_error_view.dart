import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

/// Reemplaza la caja gris/blanca que Flutter pinta en release cuando un widget falla al construirse.
/// No depende de Theme ni Scaffold (puede aparecer antes de que existan) y siempre explica qué hacer.
class AppErrorView extends StatelessWidget {
  const AppErrorView({super.key, this.details});

  final FlutterErrorDetails? details;

  /// Instala el widget de error amigable. En debug se conserva el rojo de Flutter con el detalle.
  static void install() {
    if (!kReleaseMode) return;
    ErrorWidget.builder = (details) => AppErrorView(details: details);
  }

  @override
  Widget build(BuildContext context) {
    return const Directionality(
      textDirection: TextDirection.ltr,
      child: ColoredBox(
        color: Color(0xFFFFFFFF),
        child: Center(
          child: Padding(
            padding: EdgeInsets.all(24),
            child: Text(
              'Algo salió mal al mostrar esta pantalla.\nVuelve atrás con el gesto o botón de regresar e intenta de nuevo.',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 15, color: Color(0xFF333333), decoration: TextDecoration.none),
            ),
          ),
        ),
      ),
    );
  }
}
