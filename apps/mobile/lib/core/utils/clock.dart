import 'package:uuid/uuid.dart';

/// Abstracciones de tiempo e identificadores para poder probar los casos de uso.
abstract interface class Clock {
  DateTime now();
}

class SystemClock implements Clock {
  const SystemClock();

  @override
  DateTime now() => DateTime.now().toUtc();
}

abstract interface class IdGenerator {
  String next();
}

class UuidGenerator implements IdGenerator {
  const UuidGenerator();

  static const _uuid = Uuid();

  @override
  String next() => _uuid.v4();
}
