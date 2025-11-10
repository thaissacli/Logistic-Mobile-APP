import React, { useEffect, useState, useMemo, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Image, Dimensions } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Asset } from 'expo-asset';
import { auth, db } from '../services/firebase';
import { spacing, radius, typography } from '../theme';
import { useTheme } from '../theme/Theme';
import AppHeader from '../components/Header';
import BottomBar from '../components/BottomBar';

// Pré-carrega e referencia as imagens do carrossel no topo do módulo
const CAROUSEL_IMAGES = [
  require('../assets/1.png'),
  require('../assets/2.png'),
  require('../assets/3.png'),
  require('../assets/4.png'),
  require('../assets/5.png'),
  require('../assets/6.png'),
];

export default function HomeScreen({ navigation }) {
  const { colors, shadow } = useTheme();
  const styles = useMemo(() => makeStyles(colors, shadow), [colors, shadow]);

  const [tipo, setTipo] = useState(null);
  const [nome, setNome] = useState('');
  const [coletasRecentes, setColetasRecentes] = useState([]);
  const [reposCheiosRecentes, setReposCheiosRecentes] = useState([]);

  // Preload das imagens para evitar atraso na primeira renderizaÃ§Ã£o
  useEffect(() => {
    Asset.loadAsync(CAROUSEL_IMAGES);
  }, []);

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    const buscarPerfil = async () => {
      const doc = await db.collection('usuarios').doc(uid).get();
      const dados = doc.data();
      setTipo(dados?.tipoPerfil);
      setNome(dados?.nome || 'Usuário');
    };
    buscarPerfil();
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      if (tipo === 'cliente') {
        const uid = auth.currentUser?.uid;
        const unsubscribe = db
          .collection('coletas')
          .where('clienteId', '==', uid)
          .orderBy('data', 'desc')
          .onSnapshot((snapshot) => {
            const lista = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
            setColetasRecentes(lista);
          });
        return () => unsubscribe();
      }
    }, [tipo])
  );

  useFocusEffect(
    React.useCallback(() => {
      if (tipo && tipo !== 'cliente') {
        const unsubscribe = db
          .collection('repositorios')
          .where('status', '==', 'cheio')
          .onSnapshot((snapshot) => {
            const todos = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
            const ordenados = [...todos].sort((a, b) => {
              const aT = a?.criadoEm?.toMillis ? a.criadoEm.toMillis() : 0;
              const bT = b?.criadoEm?.toMillis ? b.criadoEm.toMillis() : 0;
              return bT - aT;
            });
            setReposCheiosRecentes(ordenados.slice(0, 5));
          });
        return () => unsubscribe();
      }
    }, [tipo])
  );

  const Header = () => (
    <AppHeader title={`Olá, ${nome}`} subtitle="Home" showThemeToggle />
  );

  const CardConta = () => (
    <View style={styles.card}>
      <Text style={styles.title}>Minha Conta</Text>
      <Text style={styles.nome}>{nome}</Text>
      <Text style={styles.funcao}>{tipo === 'cliente' ? 'comerciante' : 'coletor'}</Text>
      
    </View>
  );

  const CardAcao = () => (
    <TouchableOpacity
      style={styles.card}
      onPress={() => (tipo === 'cliente' ? navigation.navigate('ListaRepositorios') : navigation.navigate('MapaColeta'))}
      activeOpacity={0.9}
    >
      <View style={styles.cardAcaoHeader}>
        <View style={styles.leftGroup}>
          <View style={styles.iconSquare}>
            <Ionicons name="trash" size={18} color={colors.primary} />
          </View>
          <Text style={styles.title}>{tipo === 'cliente' ? 'Meus repositórios' : 'Coletas e repositórios'}</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.primary} />
      </View>
    </TouchableOpacity>
  );

  const ListaUltimos = () => {

    const ultimasCinco = coletasRecentes.slice(0, 5);
    return (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Ultimas coletas</Text>
        {ultimasCinco.length === 0 ? (
          <Text style={styles.item}>Nenhuma coleta registrada ainda.</Text>
        ) : (
          ultimasCinco.map((item) => {
            let dataFormatada = '---';
            if (item.data && typeof item.data.toDate === 'function') {
              const dataObj = item.data.toDate();
              dataFormatada = `${dataObj.toLocaleDateString('pt-BR')} às ${dataObj.toLocaleTimeString('pt-BR', {
                hour: '2-digit',
                minute: '2-digit',
              })}`;
            }
            // Tenta cobrir variações de chave vindas do Firestore
            const nomeRepo =
              item['nomeRepositório'] ??
              'Repositório';
            return (
              <Text style={styles.item} key={item.id}>
                • {nomeRepo} {dataFormatada !== '---' ? `(${dataFormatada})` : ''}
              </Text>
            );
          })
        )}

        {coletasRecentes.length > 5 && (
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => navigation.navigate('HistoricoColetas')}
            activeOpacity={0.9}
          >
            <Text style={styles.primaryButtonText}>Todas as coletas</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  const ListaUltimosColetor = () => {
    const ultimas = reposCheiosRecentes.slice(0, 5);
    return (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Ultimas solicitações</Text>
        {ultimas.length === 0 ? (
          <Text style={styles.item}>Nenhuma solicitação no momento.</Text>
        ) : (
          ultimas.map((item) => (
            <Text key={item.id} style={styles.item}>• {item.nome || 'Repositorio'}</Text>
          ))
        )}
      </View>
    );
  };

  // Pequeno carrossel automático logo abaixo de ListaUltimos
  const CarouselSmall = () => {
    const scrollRef = useRef(null);
    const [index, setIndex] = useState(0);
    const [containerWidth, setContainerWidth] = useState(Math.round(Dimensions.get('window').width));

    useEffect(() => {
      const id = setInterval(() => {
        const next = (index + 1) % CAROUSEL_IMAGES.length;
        const x = next * containerWidth;
        if (scrollRef.current && containerWidth > 0) {
          scrollRef.current.scrollTo({ x, animated: true });
        }
        setIndex(next);
      }, 3000);
      return () => clearInterval(id);
    }, [index, containerWidth]);

    const imageWidth = Math.max(containerWidth - spacing.lg * 2, 0);
    const imageHeight = 150;

    return (
      <View
        style={styles.carouselContainer}
        onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)}
      >
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
        >
          {CAROUSEL_IMAGES.map((src, i) => (
            <View key={i} style={{ width: containerWidth, alignItems: 'center' }}>
              <Image source={src} style={{ width: imageWidth, height: imageHeight, borderRadius: radius.md }} resizeMode="cover" fadeDuration={0} />
            </View>
          ))}
        </ScrollView>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <ScrollView>
        <Header />
        <CardConta />
        <CardAcao />
        {tipo === 'cliente' ? <ListaUltimos /> : <ListaUltimosColetor />}
        <CarouselSmall />
      </ScrollView>

      <BottomBar
        active="home"
        showHome={true}
        showList={false}
        showMap={false}
        showReports={true}
        align="center"
        onHomePress={() => navigation.navigate('Home')}
        onReportsPress={() => navigation.navigate('Relatorios')}
      />
    </View>
  );
}

const makeStyles = (colors, shadow) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      paddingTop: 40,
      paddingHorizontal: 20,
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    title: { ...typography.subtitle, color: colors.text },
    nome: { ...typography.subtitle, color: colors.text },
    funcao: { ...typography.body, color: colors.textSecondary },
    card: {
      backgroundColor: colors.surface,
      marginTop: spacing.md,
      marginHorizontal: spacing.md,
      padding: spacing.lg,
      borderRadius: radius.md,
      position: 'relative',
      ...shadow.card,
    },
    section: {
      backgroundColor: 'transparent',
      margin: spacing.md,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.lg,
      paddingBottom: spacing.md,
      marginBottom: spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    sectionTitle: { ...typography.subtitle, fontSize: 18, color: colors.primary, marginBottom: spacing.xs },
    item: { ...typography.body, fontSize: 16, lineHeight: 22, color: colors.text, marginTop: 8 },
    cardAcaoHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    leftGroup: { flexDirection: 'row', alignItems: 'center' },
    iconSquare: {
      width: 40,
      height: 40,
      borderRadius: radius.md,
      backgroundColor: '#E6FEFF',
      borderWidth: 1,
      borderColor: '#C7F8FA',
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.md,
    },
    bottomBar: {
      flexDirection: 'row',
      justifyContent: 'center',
      padding: 16,
      borderTopWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    bottomItem: { alignItems: 'center' },
    bottomLabel: { ...typography.caption, color: colors.textSecondary },
    primaryButton: {
      marginTop: spacing.xxl,
      backgroundColor: colors.primary,
      borderRadius: radius.md,
      paddingVertical: spacing.md,
      alignItems: 'center',
      ...shadow.card,
    },
    primaryButtonText: { ...typography.subtitle, color: '#FFFFFF' },
    carouselContainer: {
      marginTop: spacing.md,
      marginBottom: spacing.lg,
      backgroundColor: 'transparent',
      overflow: 'hidden',
    },
  });


