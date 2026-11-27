import 'package:intl/intl.dart';

final _dateTime = DateFormat('d MMM yyyy, h:mm a', 'es');

String formatDateTime(DateTime? value) => value == null ? '—' : _dateTime.format(value.toLocal());
