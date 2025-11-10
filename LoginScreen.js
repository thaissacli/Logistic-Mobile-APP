import React, { useState } from 'react';
import { View, Text, StyleSheet, Alert } from 'react-native';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../services/firebase';
import Container from '../components/Container';
import AppInput from '../components/AppInput';
import AppButton from '../components/AppButton';
import Card from '../components/Card';
import { colors, spacing, typography } from '../theme';

export default function LoginScreen({ navigation }) {
    const [email, setEmail] = useState('');
    const [senha, setSenha] = useState('');

    const handleLogin = async () => {
        try {
        await signInWithEmailAndPassword(auth, email, senha);
        navigation.replace('Home');
        } catch (err) {
        Alert.alert('Erro ao entrar', err.message);
        }
    };

    const handleCadastro = async () => {
        try {
        await createUserWithEmailAndPassword(auth, email, senha);
        navigation.replace('ProfileSetup'); 
        } catch (err) {
        Alert.alert('Erro ao cadastrar', err.message);
        }
    };

    return (
        <Container style={styles.container}>
          <View style={styles.header}> 
            <Text style={styles.title}>Bem-vindo</Text>
            <Text style={styles.subtitle}>Acesse sua conta</Text>
          </View>

          <Card>
            <AppInput
              label="Email"
              placeholder="email@exemplo.com"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <AppInput
              label="Senha"
              placeholder="••••••••"
              value={senha}
              onChangeText={setSenha}
              secureTextEntry
            />
            <AppButton title="Entrar" onPress={handleLogin} />
            <View style={{ height: spacing.md }} />
            <AppButton title="Cadastrar" variant="secondary" onPress={handleCadastro} />
          </Card>
        </Container>
    );
}

const styles = StyleSheet.create({
    container: { padding: spacing.xxl, justifyContent: 'center' },
    header: { marginBottom: spacing.xxl },
    title: { ...typography.title, color: colors.text, textAlign: 'left' },
    subtitle: { ...typography.body, color: colors.textSecondary, marginTop: 4 },
});
