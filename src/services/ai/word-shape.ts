/**
 * Whether a word on its own looks like a language: how often each letter
 * follows another in it. For the words that no list has, in texts too short
 * to be told by the small words around ("speed", "subida constante").
 */

import type { SpeechLanguage } from "@/types";
import { plainWords } from "@/lib/reading-stops";

const LETTERS = "^abcdefghijklmnopqrstuvwxyz";

/** A row for each letter and a letter for each one after it, "^" being where
 *  a word starts or ends: from "a", very usual, to "z", almost never. Counted
 *  only over what is written in this repository: the app's own texts (screens,
 *  challenges, readings, guides, help and legal) and the word lists of this
 *  folder; each word once, without accents. */
const FOLLOWS: Record<SpeechLanguage, string> = {
  es:
    "zhmgihlmkkrzkjmlhnihjnkwzxxezkjhrsouqozikhzmsgglppzvooqfvvvhvvvfpvgvvhvvfpqivvvvvtfznthzzjezulzqezzjziizzzzzjeyyyeyyygyyysyeyumyylyyyyy" +
    "gnpilrolzpnzkkfqnsgfltnzmsouhuuuguuueuuiuuhuuhuufuuuuuvevvvhvvvgvvormgvvhvvevvvvvpcttthtttgtttttgtttttitttttohliihnkzzpzkjhgpsiijtlzzzm" +
    "ndsssesssnsssssessssshssssskkkkkgkkkkkkkkkkkkkkkkkkkkkjfsqqfynyfyyhnygtstnjkmyyyytfkxxfxxxfxxxxqfgxxxxjxxxxxfhzihhmmzjszstvizrqjfnmzzzp" +
    "dzmlmzpowqqzljfznqhglzpztosxfxoxgxxxixxixxgtxermhxxxxxrrrrrrrrrrrrrrrrrrrrrarrrrrfftnlfsnzhuzllphqwlmkonzzztdhvjvhsuvizzuszilrzzhkvzzzz" +
    "rezuzezzzgzzzuzfzzgzzjzzzzztiljkftpxhnxjjhtlxihjxlxxmqvevvvevvvdvvvvvhvvvvvmvvvvvlllllelllllllllllllllllllllqfqqqqqqqfqqqqqqeqqqfqqqqqq" +
    "gfqqqdqqqqqqqqqgqqqqqiqqqqqgcsjsssmssssnssgsssssmsssss",
  en:
    "zijhjjjlkkqojkmmiqigimojzpwqylijyplsiylgkgykygiglmnsluphtttfttthntgptgtthjmitttttmhxmsgxxgjxjjxxfxxjqgkxxxpxcksxmfsmxhxxornkxxmksmpsxmx" +
    "firjhkopspztklhsmqggkzmolpujhuuufiuufuuiuuguujujiupuluckwwwgrmhjwwnrnlwwilpkwwwpwgfnvpevvvgvvorpfvvmoimvvvovymnikjlkyyypikdjnukihykypyo" +
    "nnnnnfnnnnnnnnndnnnnnennnnnettttetotfttntiotttgtotttotghxtkfpxxgxohqrgpxtlllnrxhxhfkvvervvgvvrjvhgvvkrmvvvrvgkujihneskumprmlyysigpoyyoy" +
    "nmollrmmtmsmjifjktgkjhkiqqyihwwpfrwmjwwhqwiiwfljkwwwrwoooooooooooooooooooooboooooghyolepnuhynqmmhoynikmmsykydmzkzgtzkiuoppqkltujgkzozpz" +
    "fiynyfsyhgyymssjyyijllyqylyrklkiirjwjwwhkfokwghiwwwwrwtgtttbtttftttttjtttttttttttgfuuufuuiguunpjguulipuuuupuhhqiqgqqqiqqqqqqdqqqhqqqqqq" +
    "bqnoqjuuuluuomqkquujluuquumnnnnncnnnhnnnnnnnnnnnnnnnnn",
  fr:
    "zhlhiijmoknzljmmhohhjpjzzxvnzlinzpktfszilgzjthlhilzvovtgttpittthmtdttfttjnnjtttttmixlxgxxgixqlxxexxipijxxxxxikwwwcwwwfwwwwwiwwikwjwwwrw" +
    "eoskplonwowzkkgumrggkkmznzpigvvvggvvevvkvvgvvjnvkvvvvvpguuuduuuhuulphmuugpniuuuuunetttdtttitttpngttmptltttttkoollhkmzzzzjkhiqkhfgzlzqzv" +
    "phpppepppppppppepppppfppppplglllglllllllllglllllllllllihxttdxtxfxxgrxixqxmnjxxxpxpgkwwdwwwhwwwiwhgwwqwlwwwqwikviignmzkvzvzilzpphelmzzvz" +
    "oynmnpnnshsylidymphllfyyumyogxxxfxxolxxhxxghxenkkxxxxxossssssssssssssssssssasssssfhsmldtozizzrmoirslkkqnzzuzcjzmzfvzvizzzrzimqzijkzzzrz" +
    "eizvzezzpgzzzzzjzzhkllzzztzinnmmgopsiqyimlpltfhhyjylryvfvvvdvvvfvvvvvgvvivvovvvvvkkkkkkkkkkkkkkkkkkkkkkkkkkkeirkrgrrrhrrrrrrfmrrhrrrrrr" +
    "mfqkqdqqqmqqmmjjmqqgmqqqqqqbooookoooooooookooooooooooo",
};

function likeness(word: string, language: SpeechLanguage): number {
  const letters = `^${word.replace(/[^a-z]/g, "")}^`;
  let cost = 0;
  for (let i = 1; i < letters.length; i++) {
    cost += FOLLOWS[language].charCodeAt(LETTERS.indexOf(letters[i - 1]) * LETTERS.length + LETTERS.indexOf(letters[i])) - 97;
  }
  return -cost / 3;
}

/** How much more it looks like one language than the other: 0, the same. */
export function looksLike(word: string, language: SpeechLanguage, other: SpeechLanguage): number {
  const [plain = ""] = plainWords(word);
  return likeness(plain, language) - likeness(plain, other);
}

const list = (words: string) => new Set(words.trim().split(/\s+/));

/** What things are explained with: money, the body, nature, the house, tools,
 *  people. In singular, without accents. */
const EVERYDAY: Record<SpeechLanguage, Set<string>> = {
  es: list(`
    dinero moneda billete banco precio coste costo deuda prestamo ahorro impuesto tienda compra venta negocio empresa fabrica jefe dueno cliente
    sueldo gasto ganancia riqueza pobreza mercado comercio intercambio trato acuerdo norma regla ley juez voto gobierno pais estado ciudad pueblo
    guerra paz ejercito rey reino cuerpo sangre hueso musculo piel cabeza cerebro corazon pulmon estomago higado rinon boca diente ojo oreja nariz
    brazo pierna dedo pelo enfermedad enfermo dolor fiebre medico medicina vacuna remedio defensa bicho microbio germen bacteria virus gusano insecto
    animal perro gato pez pajaro ave planta arbol hoja raiz semilla flor fruta hierba bosque selva tierra suelo piedra roca arena polvo montana rio
    lago mar ola agua lluvia nube nieve hielo viento aire cielo sol luna estrella planeta luz sombra fuego humo calor frio clima invernadero gas
    liquido vapor sal azucar harina pan leche carne grasa aceite huevo arroz comida bebida receta plato olla cocina horno nevera casa puerta ventana
    pared techo mesa silla cama llave caja bolsa cuerda hilo tela ropa papel libro cuaderno lapiz carta regalo juguete pelota globo rueda coche tren
    barco avion puente carretera camino maquina motor aparato herramienta martillo tornillo pieza trozo trocito pedazo bloque ladrillo bola bolita
    grano gota capa tubo cable ordenador computadora pantalla telefono programa aplicacion red senal mensaje codigo clave copia archivo lista mapa
    plano dibujo numero cifra letra suma resta mitad fuerza energia velocidad peso tamano medida temperatura presion empuje choque golpe giro subida
    bajada caida salida llegada crecimiento aumento cambio mezcla separacion union corte rotura hinchazon tristeza alegria miedo rabia enfado sorpresa
    amor odio sueno hambre sed cansancio memoria recuerdo padre madre hijo hermano abuelo nino adulto vecino maestro profesor alumno soldado ladron
    testigo obrero grupo equipo familia tribu extra automatico electrico magnetico rojo azul verde amarillo blanco negro gris rapido lento fuerte
    debil alto bajo ancho estrecho lleno vacio caliente limpio sucio duro blando seco mojado redondo invisible pequeno diminuto enorme constante
    deficit bistec robot wifi comer beber cocinar quemar crecer encoger girar empujar atraer chocar mezclar partir repartir prestar vender comprar
    cobrar deshacer dormir correr volar nadar arder hervir congelar derretir flotar hundir estirar doblar apretar copiar borrar enviar celular digital
    album habitat neurona celula atomo molecula lente proteccion natural artificial normal nivel valor parte borde orilla superficie distancia semana
    ano hora minuto segundo acero hierro oro cobre plastico vidrio cristal madera lana goma cafe vino cerveza`),
  en: list(`
    money coin bill bank price cost debt loan saving tax store shop buy sell sale business company factory boss owner customer wage salary spend
    expense fee profit wealth growth poverty market trade swap exchange deal agreement rule law judge vote government country city town village war
    peace army king queen body blood bone muscle skin head brain heart lung stomach liver kidney mouth tooth teeth eye ear nose arm leg finger hair
    disease illness sick sickness pain fever doctor medicine vaccine cure shield defense bug germ bacteria worm insect dog cat fish bird plant tree
    leaf leaves root seed flower fruit grass wood forest jungle earth ground soil dirt stone rock sand dust mountain river lake sea ocean wave water
    rain cloud snow ice wind air sky sun moon star planet light shadow fire smoke heat cold hot weather greenhouse liquid steam salt sugar flour bread
    milk meat fat oil egg rice meal drink recipe dish pot kitchen oven fridge door window wall roof table chair bed box bag rope thread cloth clothes
    paper book notebook pencil letter gift toy ball balloon wheel car train ship boat plane bridge road path machine engine device tool hammer screw
    chunk tiny brick grain drop layer pipe wire computer screen phone program network signal code key copy file map blueprint drawing number sum half
    force strength speed weight size measure pressure push pull crash hit spin rise exit arrival increase mix mixture blend split join broken swelling
    sadness joy fear anger love hate sleep hunger thirst tired memory mother father son daughter brother sister child children adult neighbour
    neighbor teacher pupil student soldier thief worker team tribe red blue green yellow white black grey gray fast strong weak tall low wide narrow
    full empty warm dirty hard soft dry wet round flat invisible huge cheap expensive rich poor eat cook burn grow shrink bend melt freeze boil float
    sink stretch fold squeeze send spread carry build break cut throw catch owe lend borrow pay paid earn spare fake shared guess step guide plan
    leader lawmaker lawyer helper fighter maker gene protection natural artificial level edge week hour steel iron gold copper plastic glass wool
    wooden coffee wine beer stuff things chemical digital messenger builder keeper`),
  fr: list(`
    argent monnaie piece billet banque prix cout dette pret epargne impot magasin achat vente entreprise usine patron client salaire depense frais
    gain richesse pauvrete marche commerce echange accord regle loi juge vote gouvernement pays etat ville village guerre paix armee roi reine sang os
    muscle peau tete cerveau coeur poumon estomac foie rein bouche dent oeil yeux oreille nez bras jambe doigt cheveu maladie malade douleur fievre
    medecin medicament vaccin remede defense microbe bacterie virus ver insecte animal animaux chien chat poisson oiseau oiseaux plante arbre feuille
    racine graine fleur fruit herbe bois foret jungle terre sol pierre roche sable poussiere montagne riviere lac mer ocean vague eau pluie nuage
    neige glace vent air ciel soleil lune etoile planete ombre feu fumee chaleur froid meteo climat serre gaz liquide vapeur sel sucre farine pain
    lait viande graisse huile oeuf riz repas boisson recette plat casserole cuisine four frigo porte fenetre mur toit table chaise lit cle boite sac
    corde tissu vetement papier livre cahier crayon lettre cadeau jouet balle ballon roue voiture train bateau avion pont route machine moteur
    appareil outil marteau vis morceau bout brique boule bille grain goutte couche tuyau fil cable ordinateur ecran telephone programme reseau signal
    code copie fichier liste carte dessin chiffre somme vitesse poids taille mesure pression poussee choc coup hausse baisse chute sortie arrivee
    croissance augmentation changement melange separation union coupure gonflement tristesse joie colere haine sommeil faim soif fatigue memoire frere
    soeur enfant adulte voisin maitre professeur eleve soldat voleur ouvrier groupe equipe tribu rouge bleu vert jaune blanc noir gris rapide lent
    faible haut bas large etroit plein vide chaud sale propre dur mou sec mouille rond invisible enorme minuscule cher riche pauvre manger boire cuire
    bruler grandir tourner pousser attirer melanger partager preter vendre acheter payer digerer dormir courir voler nager geler fondre flotter couler
    etirer plier serrer copier envoyer digital numerique automatique electrique robot wifi protection neurone cellule atome molecule naturel
    artificiel niveau valeur bord surface distance semaine heure seconde acier fer cuivre plastique verre laine cafe vin biere bonbon bete petit grand
    fond rejeter attraper`),
};

/** From a plural, a feminine or a diminutive to the word in the list. */
const FORMS: Record<SpeechLanguage, [RegExp, string][]> = {
  es: [[/s$/, ""], [/es$/, ""], [/ces$/, "z"], [/as?$/, "o"], [/c?it([oa])s?$/, "$1"]],
  en: [[/s$/, ""], [/es$/, ""], [/ies$/, "y"], [/(?:ing|ed|er|y)$/, ""], [/(.)\1(?:ing|ed|er|y)$/, "$1"], [/(?:ing|ed|er|y)$/, "e"]],
  fr: [[/[sx]$/, ""], [/es?$/, ""], [/aux$/, "al"]],
};

export function isEveryday(word: string, language: SpeechLanguage): boolean {
  const words = EVERYDAY[language];
  return [word, ...FORMS[language].map(([ending, base]) => word.replace(ending, base))].some((one) => words.has(one));
}
