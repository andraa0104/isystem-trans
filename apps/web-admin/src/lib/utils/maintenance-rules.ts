export type EngineType = 'DIESEL' | 'GASOLINE';

export type VehicleClassKey =
  | 'PICK_UP'
  | 'TRUCK_KECIL'
  | 'TRUCK_SEDANG'
  | 'TRUCK_BESAR'
  | 'WINGBOX';

export interface MaintenanceRule {
  id: string;
  label: string;
  partSuggestion: string;
  intervalKm: number;
  intervalDays: number;
  keywords: string[];
  impactNote: string;
}

export interface MaintenanceProfile {
  vehicleClass: VehicleClassKey;
  vehicleClassLabel: string;
  engineType: EngineType;
  engineLabel: string;
  profileSummary: string;
  rules: MaintenanceRule[];
}

export function classifyVehicleClass(vehicleType: string): VehicleClassKey {
  const upper = (vehicleType || '').toUpperCase();
  if (upper.includes('PICK UP') || upper.includes('PICKUP') || upper.includes('VAN') || upper.includes('GRANDMAX')) {
    return 'PICK_UP';
  }
  if (upper.includes('WINGBOX')) {
    return 'WINGBOX';
  }
  if (
    upper.includes('BESAR') ||
    upper.includes('TRONTON') ||
    upper.includes('FUSO') ||
    upper.includes('TRAILER') ||
    upper.includes('HEAVY')
  ) {
    return 'TRUCK_BESAR';
  }
  if (upper.includes('KECIL') || upper.includes('ENGKEL') || upper.includes('CDE')) {
    return 'TRUCK_KECIL';
  }
  return 'TRUCK_SEDANG';
}

const VEHICLE_CLASS_LABELS: Record<VehicleClassKey, string> = {
  PICK_UP: 'Pick Up',
  TRUCK_KECIL: 'Truck Kecil (CDE)',
  TRUCK_SEDANG: 'Truck Sedang (CDD)',
  TRUCK_BESAR: 'Truck Besar (Heavy Duty)',
  WINGBOX: 'Wingbox'
};

/**
 * Membangun daftar aturan perawatan rutin yang disesuaikan dengan
 * kombinasi jenis kendaraan (beban/ukuran) dan jenis mesin (Diesel vs Bensin).
 */
export function getMaintenanceProfile(vehicle: {
  vehicleType: string;
  engineType?: EngineType | null;
}): MaintenanceProfile {
  const vehicleClass = classifyVehicleClass(vehicle.vehicleType);
  const engineType: EngineType = vehicle.engineType === 'GASOLINE' ? 'GASOLINE' : 'DIESEL';
  const vehicleClassLabel = VEHICLE_CLASS_LABELS[vehicleClass];
  const engineLabel = engineType === 'GASOLINE' ? 'Mesin Bensin' : 'Mesin Diesel';

  const rules: MaintenanceRule[] = [];

  // 1. OLI MESIN & FILTER OLI (interval berbeda antara bensin vs diesel dan beban kendaraan)
  if (engineType === 'GASOLINE') {
    rules.push({
      id: 'engine_oil',
      label: 'Oli Mesin Bensin & Filter Oli',
      partSuggestion: 'Oli Mesin & Filter Oli',
      intervalKm: vehicleClass === 'PICK_UP' ? 5000 : 5000,
      intervalDays: 90,
      keywords: ['oli mesin', 'filter oli', 'ganti oli', 'oli '],
      impactNote: 'Mesin bensin niaga beroperasi pada RPM tinggi sehingga oli perlu diganti lebih rutin setiap 5.000 km.'
    });
  } else {
    const dieselOilKm =
      vehicleClass === 'PICK_UP' || vehicleClass === 'TRUCK_KECIL' ? 7500 : 10000;
    rules.push({
      id: 'engine_oil',
      label: 'Oli Mesin Diesel & Filter Oli',
      partSuggestion: 'Oli Mesin & Filter Oli',
      intervalKm: dieselOilKm,
      intervalDays: 90,
      keywords: ['oli mesin', 'filter oli', 'ganti oli', 'oli '],
      impactNote: 'Menjaga pelumasan mesin diesel, mencegah jelaga berlebih, dan melindungi turbo/piston.'
    });
  }

  // 2. SISTEM BAHAN BAKAR & UDARA (sangat berbeda: Diesel pakai Filter Solar & Water Separator, Bensin pakai Filter Bensin & Busi)
  if (engineType === 'GASOLINE') {
    rules.push(
      {
        id: 'fuel_air_filter_gas',
        label: 'Filter Bensin & Filter Udara',
        partSuggestion: 'Filter Bensin & Filter Udara',
        intervalKm: 15000,
        intervalDays: 150,
        keywords: ['filter bensin', 'filter udara', 'fuel filter', 'air filter'],
        impactNote: 'Menjaga suplai bahan bakar bensin bersih dan efisiensi pembakaran tetap optimal.'
      },
      {
        id: 'spark_plugs',
        label: 'Busi, Koil & Tune-Up Pengapian',
        partSuggestion: 'Busi & Tune-Up',
        intervalKm: 20000,
        intervalDays: 180,
        keywords: ['busi', 'spark plug', 'koil', 'coil', 'tune up', 'tune-up', 'throttle body', 'pengapian'],
        impactNote: 'Khusus mesin bensin: mencegah mesin brebet, susah starter, dan konsumsi BBM boros.'
      }
    );
  } else {
    const solarFilterKm =
      vehicleClass === 'TRUCK_BESAR' || vehicleClass === 'WINGBOX'
        ? 12000
        : vehicleClass === 'TRUCK_KECIL'
          ? 12000
          : 15000;
    rules.push({
      id: 'fuel_air_filter_diesel',
      label:
        vehicleClass === 'TRUCK_BESAR' || vehicleClass === 'WINGBOX'
          ? 'Filter Solar (Primary/Secondary), Water Separator & Udara'
          : 'Filter Solar, Water Separator & Filter Udara',
      partSuggestion: 'Filter Solar & Filter Udara',
      intervalKm: solarFilterKm,
      intervalDays: 120,
      keywords: [
        'filter solar',
        'water separator',
        'filter udara',
        'fuel filter',
        'air filter',
        'solar / udara'
      ],
      impactNote: 'Krusial untuk mesin diesel: mencegah air/kotoran solar merusak injector dan supply pump.'
    });
  }

  // 3. SISTEM REM (Pick Up ringan vs Truck Sedang vs Rem Angin / Air Brake pada Truck Besar)
  if (vehicleClass === 'PICK_UP') {
    rules.push({
      id: 'brakes',
      label: 'Kampas Rem & Minyak Rem',
      partSuggestion: 'Kampas Rem',
      intervalKm: 25000,
      intervalDays: 180,
      keywords: ['kampas rem', 'rem', 'minyak rem', 'brake', 'master rem', 'cakram'],
      impactNote: 'Memastikan daya pengereman optimal untuk operasional harian niaga ringan.'
    });
  } else if (vehicleClass === 'TRUCK_BESAR' || vehicleClass === 'WINGBOX') {
    rules.push({
      id: 'brakes_heavy',
      label: 'Rem Angin (Air Brake), Air Dryer & Kampas Rem',
      partSuggestion: 'Kampas Rem & Air Dryer',
      intervalKm: 15000,
      intervalDays: 120,
      keywords: ['kampas rem', 'rem', 'tromol', 'air brake', 'air dryer', 'brake', 'master rem'],
      impactNote: 'Sangat vital untuk armada beban berat guna mencegah rem blong di turunan.'
    });
  } else {
    rules.push({
      id: 'brakes_truck',
      label: 'Kampas Rem, Tromol & Minyak Rem',
      partSuggestion: 'Kampas Rem & Tromol',
      intervalKm: vehicleClass === 'TRUCK_SEDANG' ? 18000 : 20000,
      intervalDays: 150,
      keywords: ['kampas rem', 'rem', 'tromol', 'brake', 'master rem', 'minyak rem'],
      impactNote: 'Krusial untuk keselamatan truk angkutan beban menengah.'
    });
  }

  // 4. GREASING CHASSIS / PER DAUN / KINGPIN (Khusus Truck & Wingbox, tidak relevan untuk Pick Up standar)
  if (vehicleClass !== 'PICK_UP') {
    const isHeavy = vehicleClass === 'TRUCK_BESAR' || vehicleClass === 'WINGBOX';
    rules.push({
      id: 'chassis_greasing',
      label: isHeavy
        ? 'Greasing Chassis, Kingpin & Suspensi Berat'
        : 'Greasing Chassis, Bearing Roda & Per Daun',
      partSuggestion: 'Greasing Chassis & Bearing',
      intervalKm: isHeavy ? 7500 : 10000,
      intervalDays: isHeavy ? 60 : 90,
      keywords: ['greasing', 'gemuk', 'kingpin', 'per daun', 'bearing', 'suspensi', 'chassis', 'kaki-kaki'],
      impactNote: 'Melindungi sambungan sasis, kingpin, dan suspensi truk dari keausan akibat beban muatan.'
    });
  }

  // 5. BAN, ROTASI & SPOORING
  const tireKm =
    vehicleClass === 'TRUCK_BESAR' || vehicleClass === 'WINGBOX'
      ? 18000
      : vehicleClass === 'TRUCK_SEDANG'
        ? 20000
        : 20000;
  rules.push({
    id: 'tires',
    label:
      vehicleClass === 'TRUCK_BESAR' || vehicleClass === 'WINGBOX'
        ? 'Ban Heavy Duty, Rotasi & Spooring'
        : 'Ban, Rotasi & Spooring',
    partSuggestion: 'Servis Ban & Spooring',
    intervalKm: tireKm,
    intervalDays: vehicleClass === 'TRUCK_BESAR' || vehicleClass === 'WINGBOX' ? 120 : 180,
    keywords: ['ban', 'spooring', 'balancing', 'velg', 'rotasi ban'],
    impactNote: 'Mencegah keausan ban tidak merata dan menjaga stabilitas kemudi.'
  });

  // 6. RADIATOR, COOLANT & FAN BELT
  const coolingKm =
    vehicleClass === 'TRUCK_BESAR' || vehicleClass === 'WINGBOX' ? 25000 : 30000;
  rules.push({
    id: 'radiator_belt',
    label:
      vehicleClass === 'TRUCK_BESAR' || vehicleClass === 'WINGBOX'
        ? 'Radiator, Coolant, Intercooler & Fan Belt'
        : 'Radiator, Coolant & Fan Belt',
    partSuggestion: 'Air Radiator / Fan Belt',
    intervalKm: coolingKm,
    intervalDays: vehicleClass === 'TRUCK_BESAR' || vehicleClass === 'WINGBOX' ? 180 : 270,
    keywords: ['radiator', 'coolant', 'fan belt', 'van belt', 'v-belt', 'intercooler', 'selang radiator'],
    impactNote: 'Mencegah overheat saat perjalanan jarak jauh atau tanjakan dengan muatan penuh.'
  });

  // 7. TRANSMISI, GARDAN & KOPLING
  const transKm =
    vehicleClass === 'TRUCK_BESAR' || vehicleClass === 'WINGBOX'
      ? 30000
      : vehicleClass === 'TRUCK_SEDANG' || vehicleClass === 'TRUCK_KECIL'
        ? 35000
        : 40000;
  rules.push({
    id: 'transmission',
    label: 'Oli Transmisi, Gardan & Kopling',
    partSuggestion: 'Oli Transmisi & Gardan',
    intervalKm: transKm,
    intervalDays: vehicleClass === 'PICK_UP' ? 365 : 300,
    keywords: ['transmisi', 'gardan', 'kopling', 'oli transmisi', 'oli gardan'],
    impactNote: 'Menjaga perpindahan gigi tetap halus dan mencegah selip kopling.'
  });

  // 8. KALIBRASI INJECTOR / NOZZLE & TURBO (Khusus Diesel Truck)
  if (engineType === 'DIESEL' && vehicleClass !== 'PICK_UP') {
    rules.push({
      id: 'diesel_injector',
      label: 'Kalibrasi Injector / Nozzle & Cek Turbo',
      partSuggestion: 'Injector / Nozzle',
      intervalKm: 50000,
      intervalDays: 365,
      keywords: ['injector', 'nozzle', 'bospom', 'supply pump', 'turbo', 'kalibrasi'],
      impactNote: 'Khusus truk diesel: menjaga tenaga mesin tetap optimal dan mengurangi asap hitam.'
    });
  }

  // 9. HIDROLIK WINGBOX (Khusus Wingbox)
  if (vehicleClass === 'WINGBOX') {
    rules.push({
      id: 'wingbox_hydraulic',
      label: 'Sistem Hidrolik Wingbox & Pengunci Box',
      partSuggestion: 'Hidrolik Wingbox',
      intervalKm: 20000,
      intervalDays: 180,
      keywords: ['hidrolik', 'wingbox', 'oli hidrolik', 'seal hidrolik', 'engsel box'],
      impactNote: 'Khusus armada Wingbox: memastikan bukaan sayap hidrolik lancar dan tidak bocor.'
    });
  }

  // 10. AKI & KELISTRIKAN
  rules.push({
    id: 'battery',
    label:
      vehicleClass === 'TRUCK_SEDANG' || vehicleClass === 'TRUCK_BESAR' || vehicleClass === 'WINGBOX'
        ? 'Aki (24V) & Sistem Kelistrikan'
        : 'Aki (12V) & Sistem Kelistrikan',
    partSuggestion: 'Aki / Kelistrikan',
    intervalKm: vehicleClass === 'PICK_UP' ? 40000 : 50000,
    intervalDays: 365,
    keywords: ['aki', 'accu', 'baterai', 'kelistrikan', 'alternator', 'dinamo'],
    impactNote: 'Menghindari mogok mendadak akibat aki drop atau pengisian alternator lemah.'
  });

  return {
    vehicleClass,
    vehicleClassLabel,
    engineType,
    engineLabel,
    profileSummary: `${vehicleClassLabel} • ${engineLabel}`,
    rules
  };
}
