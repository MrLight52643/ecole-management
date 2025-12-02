/**
 * Liste complète des 114 sourates du Coran
 * Format: { numero, nom_arabe, nom_francais, nombre_versets }
 */

export type Sourate = {
  numero: number;
  nom_arabe: string;
  nom_francais: string;
  nombre_versets: number;
};

export const SOURATES: Sourate[] = [
  { numero: 1, nom_arabe: 'الفاتحة', nom_francais: 'Al-Fatiha (L\'Ouverture)', nombre_versets: 7 },
  { numero: 2, nom_arabe: 'البقرة', nom_francais: 'Al-Baqara (La Vache)', nombre_versets: 286 },
  { numero: 3, nom_arabe: 'آل عمران', nom_francais: 'Ali Imran (La Famille d\'Imran)', nombre_versets: 200 },
  { numero: 4, nom_arabe: 'النساء', nom_francais: 'An-Nisa (Les Femmes)', nombre_versets: 176 },
  { numero: 5, nom_arabe: 'المائدة', nom_francais: 'Al-Maida (La Table)', nombre_versets: 120 },
  { numero: 6, nom_arabe: 'الأنعام', nom_francais: 'Al-Anam (Les Bestiaux)', nombre_versets: 165 },
  { numero: 7, nom_arabe: 'الأعراف', nom_francais: 'Al-Araf (Les Murailles)', nombre_versets: 206 },
  { numero: 8, nom_arabe: 'الأنفال', nom_francais: 'Al-Anfal (Le Butin)', nombre_versets: 75 },
  { numero: 9, nom_arabe: 'التوبة', nom_francais: 'At-Tawba (Le Repentir)', nombre_versets: 129 },
  { numero: 10, nom_arabe: 'يونس', nom_francais: 'Yunus (Jonas)', nombre_versets: 109 },
  { numero: 11, nom_arabe: 'هود', nom_francais: 'Hud', nombre_versets: 123 },
  { numero: 12, nom_arabe: 'يوسف', nom_francais: 'Yusuf (Joseph)', nombre_versets: 111 },
  { numero: 13, nom_arabe: 'الرعد', nom_francais: 'Ar-Rad (Le Tonnerre)', nombre_versets: 43 },
  { numero: 14, nom_arabe: 'إبراهيم', nom_francais: 'Ibrahim (Abraham)', nombre_versets: 52 },
  { numero: 15, nom_arabe: 'الحجر', nom_francais: 'Al-Hijr', nombre_versets: 99 },
  { numero: 16, nom_arabe: 'النحل', nom_francais: 'An-Nahl (Les Abeilles)', nombre_versets: 128 },
  { numero: 17, nom_arabe: 'الإسراء', nom_francais: 'Al-Isra (Le Voyage Nocturne)', nombre_versets: 111 },
  { numero: 18, nom_arabe: 'الكهف', nom_francais: 'Al-Kahf (La Caverne)', nombre_versets: 110 },
  { numero: 19, nom_arabe: 'مريم', nom_francais: 'Maryam (Marie)', nombre_versets: 98 },
  { numero: 20, nom_arabe: 'طه', nom_francais: 'Ta-Ha', nombre_versets: 135 },
  { numero: 21, nom_arabe: 'الأنبياء', nom_francais: 'Al-Anbiya (Les Prophètes)', nombre_versets: 112 },
  { numero: 22, nom_arabe: 'الحج', nom_francais: 'Al-Hajj (Le Pèlerinage)', nombre_versets: 78 },
  { numero: 23, nom_arabe: 'المؤمنون', nom_francais: 'Al-Muminun (Les Croyants)', nombre_versets: 118 },
  { numero: 24, nom_arabe: 'النور', nom_francais: 'An-Nur (La Lumière)', nombre_versets: 64 },
  { numero: 25, nom_arabe: 'الفرقان', nom_francais: 'Al-Furqan (Le Discernement)', nombre_versets: 77 },
  { numero: 26, nom_arabe: 'الشعراء', nom_francais: 'Ash-Shuara (Les Poètes)', nombre_versets: 227 },
  { numero: 27, nom_arabe: 'النمل', nom_francais: 'An-Naml (Les Fourmis)', nombre_versets: 93 },
  { numero: 28, nom_arabe: 'القصص', nom_francais: 'Al-Qasas (Le Récit)', nombre_versets: 88 },
  { numero: 29, nom_arabe: 'العنكبوت', nom_francais: 'Al-Ankabut (L\'Araignée)', nombre_versets: 69 },
  { numero: 30, nom_arabe: 'الروم', nom_francais: 'Ar-Rum (Les Romains)', nombre_versets: 60 },
  { numero: 31, nom_arabe: 'لقمان', nom_francais: 'Luqman', nombre_versets: 34 },
  { numero: 32, nom_arabe: 'السجدة', nom_francais: 'As-Sajda (La Prosternation)', nombre_versets: 30 },
  { numero: 33, nom_arabe: 'الأحزاب', nom_francais: 'Al-Ahzab (Les Coalisés)', nombre_versets: 73 },
  { numero: 34, nom_arabe: 'سبأ', nom_francais: 'Saba', nombre_versets: 54 },
  { numero: 35, nom_arabe: 'فاطر', nom_francais: 'Fatir (Le Créateur)', nombre_versets: 45 },
  { numero: 36, nom_arabe: 'يس', nom_francais: 'Ya-Sin', nombre_versets: 83 },
  { numero: 37, nom_arabe: 'الصافات', nom_francais: 'As-Saffat (Les Rangés)', nombre_versets: 182 },
  { numero: 38, nom_arabe: 'ص', nom_francais: 'Sad', nombre_versets: 88 },
  { numero: 39, nom_arabe: 'الزمر', nom_francais: 'Az-Zumar (Les Groupes)', nombre_versets: 75 },
  { numero: 40, nom_arabe: 'غافر', nom_francais: 'Ghafir (Le Pardonneur)', nombre_versets: 85 },
  { numero: 41, nom_arabe: 'فصلت', nom_francais: 'Fussilat (Les Versets Détaillés)', nombre_versets: 54 },
  { numero: 42, nom_arabe: 'الشورى', nom_francais: 'Ash-Shura (La Consultation)', nombre_versets: 53 },
  { numero: 43, nom_arabe: 'الزخرف', nom_francais: 'Az-Zukhruf (L\'Ornement)', nombre_versets: 89 },
  { numero: 44, nom_arabe: 'الدخان', nom_francais: 'Ad-Dukhan (La Fumée)', nombre_versets: 59 },
  { numero: 45, nom_arabe: 'الجاثية', nom_francais: 'Al-Jathiya (L\'Agenouillée)', nombre_versets: 37 },
  { numero: 46, nom_arabe: 'الأحقاف', nom_francais: 'Al-Ahqaf (Les Dunes)', nombre_versets: 35 },
  { numero: 47, nom_arabe: 'محمد', nom_francais: 'Muhammad', nombre_versets: 38 },
  { numero: 48, nom_arabe: 'الفتح', nom_francais: 'Al-Fath (La Victoire)', nombre_versets: 29 },
  { numero: 49, nom_arabe: 'الحجرات', nom_francais: 'Al-Hujurat (Les Appartements)', nombre_versets: 18 },
  { numero: 50, nom_arabe: 'ق', nom_francais: 'Qaf', nombre_versets: 45 },
  { numero: 51, nom_arabe: 'الذاريات', nom_francais: 'Adh-Dhariyat (Les Vents)', nombre_versets: 60 },
  { numero: 52, nom_arabe: 'الطور', nom_francais: 'At-Tur (Le Mont)', nombre_versets: 49 },
  { numero: 53, nom_arabe: 'النجم', nom_francais: 'An-Najm (L\'Étoile)', nombre_versets: 62 },
  { numero: 54, nom_arabe: 'القمر', nom_francais: 'Al-Qamar (La Lune)', nombre_versets: 55 },
  { numero: 55, nom_arabe: 'الرحمن', nom_francais: 'Ar-Rahman (Le Tout Miséricordieux)', nombre_versets: 78 },
  { numero: 56, nom_arabe: 'الواقعة', nom_francais: 'Al-Waqia (L\'Événement)', nombre_versets: 96 },
  { numero: 57, nom_arabe: 'الحديد', nom_francais: 'Al-Hadid (Le Fer)', nombre_versets: 29 },
  { numero: 58, nom_arabe: 'المجادلة', nom_francais: 'Al-Mujadila (La Discussion)', nombre_versets: 22 },
  { numero: 59, nom_arabe: 'الحشر', nom_francais: 'Al-Hashr (L\'Exode)', nombre_versets: 24 },
  { numero: 60, nom_arabe: 'الممتحنة', nom_francais: 'Al-Mumtahina (L\'Éprouvée)', nombre_versets: 13 },
  { numero: 61, nom_arabe: 'الصف', nom_francais: 'As-Saff (Le Rang)', nombre_versets: 14 },
  { numero: 62, nom_arabe: 'الجمعة', nom_francais: 'Al-Jumua (Le Vendredi)', nombre_versets: 11 },
  { numero: 63, nom_arabe: 'المنافقون', nom_francais: 'Al-Munafiqun (Les Hypocrites)', nombre_versets: 11 },
  { numero: 64, nom_arabe: 'التغابن', nom_francais: 'At-Taghabun (La Grande Perte)', nombre_versets: 18 },
  { numero: 65, nom_arabe: 'الطلاق', nom_francais: 'At-Talaq (Le Divorce)', nombre_versets: 12 },
  { numero: 66, nom_arabe: 'التحريم', nom_francais: 'At-Tahrim (L\'Interdiction)', nombre_versets: 12 },
  { numero: 67, nom_arabe: 'الملك', nom_francais: 'Al-Mulk (La Royauté)', nombre_versets: 30 },
  { numero: 68, nom_arabe: 'القلم', nom_francais: 'Al-Qalam (La Plume)', nombre_versets: 52 },
  { numero: 69, nom_arabe: 'الحاقة', nom_francais: 'Al-Haqqa (Celle qui montre la vérité)', nombre_versets: 52 },
  { numero: 70, nom_arabe: 'المعارج', nom_francais: 'Al-Maarij (Les Voies d\'Ascension)', nombre_versets: 44 },
  { numero: 71, nom_arabe: 'نوح', nom_francais: 'Nuh (Noé)', nombre_versets: 28 },
  { numero: 72, nom_arabe: 'الجن', nom_francais: 'Al-Jinn (Les Djinns)', nombre_versets: 28 },
  { numero: 73, nom_arabe: 'المزمل', nom_francais: 'Al-Muzzammil (L\'Enveloppé)', nombre_versets: 20 },
  { numero: 74, nom_arabe: 'المدثر', nom_francais: 'Al-Muddaththir (Le Revêtu)', nombre_versets: 56 },
  { numero: 75, nom_arabe: 'القيامة', nom_francais: 'Al-Qiyama (La Résurrection)', nombre_versets: 40 },
  { numero: 76, nom_arabe: 'الإنسان', nom_francais: 'Al-Insan (L\'Homme)', nombre_versets: 31 },
  { numero: 77, nom_arabe: 'المرسلات', nom_francais: 'Al-Mursalat (Les Envoyés)', nombre_versets: 50 },
  { numero: 78, nom_arabe: 'النبأ', nom_francais: 'An-Naba (La Nouvelle)', nombre_versets: 40 },
  { numero: 79, nom_arabe: 'النازعات', nom_francais: 'An-Naziat (Les Anges qui arrachent)', nombre_versets: 46 },
  { numero: 80, nom_arabe: 'عبس', nom_francais: 'Abasa (Il s\'est renfrogné)', nombre_versets: 42 },
  { numero: 81, nom_arabe: 'التكوير', nom_francais: 'At-Takwir (L\'Obscurcissement)', nombre_versets: 29 },
  { numero: 82, nom_arabe: 'الانفطار', nom_francais: 'Al-Infitar (La Rupture)', nombre_versets: 19 },
  { numero: 83, nom_arabe: 'المطففين', nom_francais: 'Al-Mutaffifin (Les Fraudeurs)', nombre_versets: 36 },
  { numero: 84, nom_arabe: 'الانشقاق', nom_francais: 'Al-Inshiqaq (La Déchirure)', nombre_versets: 25 },
  { numero: 85, nom_arabe: 'البروج', nom_francais: 'Al-Buruj (Les Constellations)', nombre_versets: 22 },
  { numero: 86, nom_arabe: 'الطارق', nom_francais: 'At-Tariq (L\'Astre Nocturne)', nombre_versets: 17 },
  { numero: 87, nom_arabe: 'الأعلى', nom_francais: 'Al-Ala (Le Très-Haut)', nombre_versets: 19 },
  { numero: 88, nom_arabe: 'الغاشية', nom_francais: 'Al-Ghashiya (L\'Enveloppante)', nombre_versets: 26 },
  { numero: 89, nom_arabe: 'الفجر', nom_francais: 'Al-Fajr (L\'Aube)', nombre_versets: 30 },
  { numero: 90, nom_arabe: 'البلد', nom_francais: 'Al-Balad (La Cité)', nombre_versets: 20 },
  { numero: 91, nom_arabe: 'الشمس', nom_francais: 'Ash-Shams (Le Soleil)', nombre_versets: 15 },
  { numero: 92, nom_arabe: 'الليل', nom_francais: 'Al-Layl (La Nuit)', nombre_versets: 21 },
  { numero: 93, nom_arabe: 'الضحى', nom_francais: 'Ad-Duha (Le Jour Montant)', nombre_versets: 11 },
  { numero: 94, nom_arabe: 'الشرح', nom_francais: 'Ash-Sharh (L\'Ouverture)', nombre_versets: 8 },
  { numero: 95, nom_arabe: 'التين', nom_francais: 'At-Tin (Le Figuier)', nombre_versets: 8 },
  { numero: 96, nom_arabe: 'العلق', nom_francais: 'Al-Alaq (L\'Adhérence)', nombre_versets: 19 },
  { numero: 97, nom_arabe: 'القدر', nom_francais: 'Al-Qadr (La Destinée)', nombre_versets: 5 },
  { numero: 98, nom_arabe: 'البينة', nom_francais: 'Al-Bayyina (La Preuve)', nombre_versets: 8 },
  { numero: 99, nom_arabe: 'الزلزلة', nom_francais: 'Az-Zalzala (Le Séisme)', nombre_versets: 8 },
  { numero: 100, nom_arabe: 'العاديات', nom_francais: 'Al-Adiyat (Les Coursiers)', nombre_versets: 11 },
  { numero: 101, nom_arabe: 'القارعة', nom_francais: 'Al-Qaria (Le Fracas)', nombre_versets: 11 },
  { numero: 102, nom_arabe: 'التكاثر', nom_francais: 'At-Takathur (La Course aux Richesses)', nombre_versets: 8 },
  { numero: 103, nom_arabe: 'العصر', nom_francais: 'Al-Asr (Le Temps)', nombre_versets: 3 },
  { numero: 104, nom_arabe: 'الهمزة', nom_francais: 'Al-Humaza (Les Calomniateurs)', nombre_versets: 9 },
  { numero: 105, nom_arabe: 'الفيل', nom_francais: 'Al-Fil (L\'Éléphant)', nombre_versets: 5 },
  { numero: 106, nom_arabe: 'قريش', nom_francais: 'Quraysh', nombre_versets: 4 },
  { numero: 107, nom_arabe: 'الماعون', nom_francais: 'Al-Maun (L\'Ustensile)', nombre_versets: 7 },
  { numero: 108, nom_arabe: 'الكوثر', nom_francais: 'Al-Kawthar (L\'Abondance)', nombre_versets: 3 },
  { numero: 109, nom_arabe: 'الكافرون', nom_francais: 'Al-Kafirun (Les Infidèles)', nombre_versets: 6 },
  { numero: 110, nom_arabe: 'النصر', nom_francais: 'An-Nasr (Les Secours)', nombre_versets: 3 },
  { numero: 111, nom_arabe: 'المسد', nom_francais: 'Al-Masad (Les Fibres)', nombre_versets: 5 },
  { numero: 112, nom_arabe: 'الإخلاص', nom_francais: 'Al-Ikhlas (Le Monothéisme)', nombre_versets: 4 },
  { numero: 113, nom_arabe: 'الفلق', nom_francais: 'Al-Falaq (L\'Aube Naissante)', nombre_versets: 5 },
  { numero: 114, nom_arabe: 'الناس', nom_francais: 'An-Nas (Les Hommes)', nombre_versets: 6 },
];

/**
 * Obtenir une sourate par son numéro
 */
export function getSourateParNumero(numero: number): Sourate | undefined {
  return SOURATES.find((s) => s.numero === numero);
}

/**
 * Obtenir le nom de la sourate par numéro
 */
export function getNomSourate(numero: number): string {
  const sourate = getSourateParNumero(numero);
  return sourate ? `${sourate.numero}. ${sourate.nom_francais}` : `Sourate ${numero}`;
}

/**
 * Obtenir le nombre de versets d'une sourate
 */
export function getNombreVersets(numero: number): number {
  const sourate = getSourateParNumero(numero);
  return sourate?.nombre_versets || 0;
}
