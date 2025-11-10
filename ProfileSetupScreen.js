import React, { useState } from 'react';
import { View, Text, StyleSheet, Alert } from 'react-native';
import { firebase, auth, db } from '../services/firebase';
import Container from '../components/Container';
import Card from '../components/Card';
import AppButton from '../components/AppButton';
import AppInput from '../components/AppInput';
import { colors, spacing, typography } from '../theme';

export default function ProfileSetupScreen({ navigation }) {
  const uid = auth.currentUser?.uid;
  const [nome, setNome] = useState('');

  const salvarPerfil = async (tipo) => {
    try {
      if (!nome.trim()) {
        Alert.alert('Nome necessário', 'Por favor, informe seu nome.');
        return;
      }
      await db.collection('usuarios').doc(uid).set({
        tipoPerfil: tipo,
        nome: nome.trim(),
        criadoEm: firebase.firestore.FieldValue.serverTimestamp(),
      });
      navigation.replace('Home');
    } catch (error) {
      Alert.alert('Erro', 'Não foi possível salvar o perfil.');
    }
  };

  return (
    <Container style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.titulo}>Escolha seu perfil</Text>
        <Text style={styles.subtitulo}>Isso ajuda a personalizar sua experiência</Text>
      </View>
      <Card>
        <AppInput
          label="Seu nome"
          placeholder="Como devemos chamar você?"
          value={nome}
          onChangeText={setNome}
          autoCapitalize="words"
        />
        <AppButton title="Cliente (Estabelecimento)" onPress={() => salvarPerfil('cliente')} />
        <View style={{ height: spacing.md }} />
        <AppButton title="Coletor" variant="secondary" onPress={() => salvarPerfil('coletor')} />
      </Card>
    </Container>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: spacing.xxl, justifyContent: 'center' },
  header: { marginBottom: spacing.xxl },
  titulo: { ...typography.title, color: colors.text },
  subtitulo: { ...typography.body, color: colors.textSecondary, marginTop: 4 },
});
