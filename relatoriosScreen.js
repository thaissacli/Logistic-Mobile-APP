import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useTheme } from '../theme/Theme';
import { spacing, typography, radius } from '../theme';
import { auth, db } from '../services/firebase';

// Helpers para lidar com nomes de campos
const getRepoNome = (c) => c?.['nomeRepositório'] ?? c?.repoNome ?? 'Repositório';

export default function RelatoriosScreen() {
  const { colors, shadow } = useTheme();
  const styles = useMemo(() => makeStyles(colors, shadow), [colors, shadow]);

  const [tipo, setTipo] = useState(null);
  const [coletas, setColetas] = useState([]);
  const [clientes, setClientes] = useState({});

  const [periodo, setPeriodo] = useState('30d');
  const [groupBy] = useState('repo'); // Mantido fixo, pois não há UI para alterar
  const [search] = useState('');      // Mantido fixo, pois não há UI para alterar
  const [sortBy, setSortBy] = useState('count');
  const [sortDir, setSortDir] = useState('desc');

  // Carrega perfil para checar se é coletor
  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    db.collection('usuarios')
      .doc(uid)
      .get()
      .then((doc) => setTipo(doc.data()?.tipoPerfil ?? null))
      .catch(() => setTipo(null));
  }, []);

  // Assina coletas do coletor (tempo real)
  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid || tipo !== 'coletor') return;
    const unsub = db
      .collection('coletas')
      .where('coletorId', '==', uid)
      .onSnapshot((snap) => {
        setColetas(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      });
    return () => unsub();
  }, [tipo]);

  // Busca nomes de clientes referenciados nas coletas (cache simples)
  useEffect(() => {
    if (!coletas.length) return;
    const ids = Array.from(new Set(coletas.map((c) => c?.clienteId).filter(Boolean)));
    const faltando = ids.filter((id) => !clientes[id]);
    if (!faltando.length) return;
    Promise.all(
      faltando.map((id) =>
        db
          .collection('usuarios')
          .doc(id)
          .get()
          .then((doc) => ({ id, nome: doc.data()?.nome || id }))
          .catch(() => ({ id, nome: id }))
      )
    ).then((arr) => {
      setClientes((prev) => {
        const next = { ...prev };
        arr.forEach(({ id, nome }) => (next[id] = nome));
        return next;
      });
    });
  }, [coletas, clientes]);

  const toggleSort = useCallback(
    (key) => {
      setSortBy((prevKey) => {
        if (prevKey === key) {
          setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
          return prevKey;
        }
        setSortDir(key === 'grupo' ? 'asc' : 'desc');
        return key;
      });
    },
    []
  );

  // Monta linhas da tabela dinâmica
  const linhas = useMemo(() => {
    if (tipo !== 'coletor') return [];

    const agora = new Date();
    const inicioHoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
    const limite = periodo === 'hoje'
      ? inicioHoje
      : periodo === '7d'
      ? new Date(agora.getTime() - 7 * 24 * 60 * 60 * 1000)
      : periodo === '30d'
      ? new Date(agora.getTime() - 30 * 24 * 60 * 60 * 1000)
      : null;

    const termo = search.trim().toLowerCase();

    const filtradas = coletas.filter((c) => {
      const ts = c?.data;
      const d = ts && typeof ts.toDate === 'function' ? ts.toDate() : null;
      if (limite) {
        if (!d) return false;
        if (periodo === 'hoje') {
          if (
            d.getFullYear() !== agora.getFullYear() ||
            d.getMonth() !== agora.getMonth() ||
            d.getDate() !== agora.getDate()
          )
            return false;
        } else if (d < limite) return false;
      }
      if (!termo) return true;
      const repo = (getRepoNome(c) || '').toLowerCase();
      const clienteNome = (clientes[c?.clienteId] || c?.clienteId || '').toLowerCase();
      return repo.includes(termo) || clienteNome.includes(termo);
    });

    const mapa = new Map();
    for (const c of filtradas) {
      const ts = c?.data;
      const d = ts && typeof ts.toDate === 'function' ? ts.toDate() : null;
      let chave = '';
      let rotulo = '';
      if (groupBy === 'repo') {
        rotulo = getRepoNome(c);
        chave = `repo:${rotulo}`;
      } else if (groupBy === 'cliente') {
        const nm = clientes[c?.clienteId] || c?.clienteId || 'Cliente';
        rotulo = nm;
        chave = `cli:${c?.clienteId || nm}`;
      } else {
        if (!d) continue;
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        rotulo = `${dd}/${mm}/${yyyy}`;
        chave = `dia:${yyyy}-${mm}-${dd}`;
      }
      const atual = mapa.get(chave) || { grupo: rotulo, count: 0, ultima: null };
      atual.count += 1;
      if (d && (!atual.ultima || d > atual.ultima)) atual.ultima = d;
      mapa.set(chave, atual);
    }

    const arr = Array.from(mapa.values()).map((r) => ({
      ...r,
      ultimaStr: r.ultima
        ? `${r.ultima.toLocaleDateString('pt-BR')} ${r.ultima.toLocaleTimeString('pt-BR', {
            hour: '2-digit',
            minute: '2-digit',
          })}`
        : '—',
    }));

    arr.sort((a, b) => {
      const dir = sortDir === 'asc' ? 1 : -1;
      if (sortBy === 'count') return dir * (a.count - b.count);
      if (sortBy === 'grupo') return dir * a.grupo.localeCompare(b.grupo, 'pt-BR');
      if (sortBy === 'ultima') {
        const at = a.ultima ? a.ultima.getTime() : 0;
        const bt = b.ultima ? b.ultima.getTime() : 0;
        return dir * (at - bt);
      }
      return 0;
    });
    return arr;
  }, [tipo, coletas, clientes, periodo, groupBy, search, sortBy, sortDir]);

  const Filtros = React.memo(() => (
    <View style={styles.filtros}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filtrosRow}>
        {[
          { k: 'hoje', label: 'Hoje' },
          { k: '7d', label: '7 dias' },
          { k: '30d', label: '30 dias' },
        ].map((opt) => (
          <TouchableOpacity
            key={opt.k}
            onPress={() => setPeriodo(opt.k)}
            activeOpacity={0.9}
            style={[styles.chip, periodo === opt.k && styles.chipAtivo]}
          >
            <Text style={[styles.chipTexto, periodo === opt.k && styles.chipTextoAtivo]}>{opt.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  ));

  const TabelaDinamica = React.memo(() => (
    <View style={styles.tabela}>
      <View style={styles.thead}>
        <TouchableOpacity style={[styles.cell, styles.cellGrow]} onPress={() => toggleSort('grupo')}>
          <Text style={styles.th}>Grupo {sortBy === 'grupo' ? (sortDir === 'asc' ? '▲' : '▼') : ''}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.cell, styles.cellSm]} onPress={() => toggleSort('count')}>
          <Text style={styles.th}>Qtde {sortBy === 'count' ? (sortDir === 'asc' ? '▲' : '▼') : ''}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.cell, styles.cellMd]} onPress={() => toggleSort('ultima')}>
          <Text style={styles.th}>Última {sortBy === 'ultima' ? (sortDir === 'asc' ? '▲' : '▼') : ''}</Text>
        </TouchableOpacity>
      </View>
      {linhas.length === 0 ? (
        <Text style={styles.vazio}>Nenhum registro no período.</Text>
      ) : (
        linhas.map((r, idx) => (
          <View key={idx} style={[styles.tr, idx % 2 === 1 && styles.trAlt]}>
            <View style={[styles.cell, styles.cellGrow]}>
              <Text style={styles.td}>{r.grupo}</Text>
            </View>
            <View style={[styles.cell, styles.cellSm]}>
              <Text style={styles.td}>{r.count}</Text>
            </View>
            <View style={[styles.cell, styles.cellMd]}>
              <Text style={styles.td}>{r.ultimaStr}</Text>
            </View>
          </View>
        ))
      )}
    </View>
  ));

  return (
    <View style={styles.container}>
      <View>
        {tipo !== 'coletor' ? (
          <View style={styles.bloqueadoBox}>
            <Text style={styles.bloqueadoTitulo}>Relatórios</Text>
            <Text style={styles.bloqueadoTexto}>Disponível apenas para perfis de coletor.</Text>
          </View>
        ) : (
          <View style={styles.content}>
            <Text style={styles.titulo}>Resumo geral das coletas</Text>
            <ScrollView>
              <Filtros />
              <TabelaDinamica />
            </ScrollView>
          </View>
        )}
      </View>
    </View>
  );
}

const makeStyles = (colors, shadow) =>
  StyleSheet.create({
    container: { backgroundColor: colors.background, flex: 1, paddingTop: spacing.xxl },
    content: { paddingTop: spacing.xl },
    titulo: { ...typography.subtitle, color: colors.primary, marginTop: spacing.xxl, marginBottom: spacing.lg, textAlign: 'center', fontSize: 22 },
    filtros: { marginBottom: spacing.md, alignItems: 'center' },
    filtrosRow: { paddingHorizontal: spacing.xxl, alignItems: 'center' },
    chip: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      marginRight: spacing.sm,
    },
    chipAtivo: { backgroundColor: '#E6FEFF', borderColor: '#C7F8FA' },
    chipTexto: { ...typography.caption, color: colors.textSecondary, fontSize: 14 },
    chipTextoAtivo: { color: colors.primary },
    tabela: {
      marginTop: spacing.mg,
      marginHorizontal: spacing.xxl,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      overflow: 'hidden',
      ...shadow.card,
    },
    thead: {
      flexDirection: 'row',
      backgroundColor: '#F1F5F9',
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    tr: { flexDirection: 'row' },
    trAlt: { backgroundColor: colors.background },
    cell: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRightWidth: 1, borderRightColor: colors.border },
    cellGrow: { flex: 1, minWidth: 140 },
    cellSm: { width: 70 },
    cellMd: { width: 160 },
    th: { ...typography.caption, color: colors.textSecondary },
    td: { ...typography.body, color: colors.text },
    vazio: { padding: spacing.lg, textAlign: 'center', color: colors.textSecondary },
    bloqueadoBox: { padding: spacing.xxl },
    bloqueadoTitulo: { ...typography.title, color: colors.text, textAlign: 'center', marginTop: spacing.xxl },
    bloqueadoTexto: { ...typography.body, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.md },
  });