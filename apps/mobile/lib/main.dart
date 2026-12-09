import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive_ce_flutter/hive_ce_flutter.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:material_ui/material_ui.dart';

import 'app.dart';
import 'core/di/core_providers.dart';
import 'core/storage/key_value_store.dart';
import 'core/widgets/app_error_view.dart';
import 'features/assets/presentation/controllers/guided_360_controller.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  AppErrorView.install();
  await Future.wait([Hive.initFlutter('silk'), initializeDateFormatting('es')]);

  final stores = await Future.wait([
    HiveKeyValueStore.open('session'),
    HiveKeyValueStore.open('asset_cache'),
    HiveKeyValueStore.open('catalog'),
    HiveKeyValueStore.open('pending_movements'),
    HiveKeyValueStore.open('dashboard'),
    HiveKeyValueStore.open('guided_360'),
  ]);

  runApp(
    ProviderScope(
      // Los errores de red se muestran al usuario; no se reintentan en silencio.
      retry: (_, _) => null,
      overrides: [
        sessionStoreProvider.overrideWithValue(stores[0]),
        assetCacheStoreProvider.overrideWithValue(stores[1]),
        catalogStoreProvider.overrideWithValue(stores[2]),
        pendingMovementsStoreProvider.overrideWithValue(stores[3]),
        dashboardStoreProvider.overrideWithValue(stores[4]),
        guided360StoreProvider.overrideWithValue(stores[5]),
      ],
      child: const SilkApp(),
    ),
  );
}
