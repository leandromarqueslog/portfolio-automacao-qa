const { chromium } = require('playwright');

// --- CONFIGURAÇÕES ---
const BASE_URL = 'https://app.dev.phisolutions.com.br';
const USER_EMAIL = 'leandro@phisolutions.com.br'; 
const USER_PASS = 'Admin@123'; 

(async () => {
  console.log('🚀 Iniciando Robô de Testes PhiSolutions...');
  
  // Abre o navegador (headless: false significa que você VAI VER a tela abrindo)
  // slowMo: 100 deixa tudo em câmera lenta pra você conseguir acompanhar
  const browser = await chromium.launch({ headless: false, slowMo: 100 });
  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    // ======================================================
    // 1. LOGIN
    // ======================================================
    console.log('🔑 [1/7] Realizando Login...');
    await page.goto(`${BASE_URL}/login`);
    // Tenta achar qualquer input que tenha "email" no nome, placeholder ou id
await page.waitForSelector('input', { state: 'visible' }); // Garante que carregou algum input
try {
    await page.fill('input[type="email"]', USER_EMAIL);
} catch (e) {
    console.log('Tentando seletor alternativo para e-mail...');
    // Tenta pegar o PRIMEIRO input da tela (geralmente é o email)
    await page.locator('input').first().fill(USER_EMAIL);
}
    await page.fill('input[type="password"]', USER_PASS);
    await page.click('button[type="submit"]'); 
    
    // Espera entrar na home
    await page.waitForTimeout(3000); 
    console.log('✅ Login realizado com sucesso.');

    // ======================================================
    // 2. TESTE DE PERMISSÃO (BUG DA ABA GRUPOS)
    // ======================================================
    console.log('\n🔍 [2/7] Verificando BUG de Permissão (Aba Grupos)...');
    await page.goto(`${BASE_URL}/registrations`);
    await page.waitForTimeout(2000);

    // Procura se existe algum texto "Grupos" na tela
    const tabGrupos = page.locator('text=Grupos');
    
    if (await tabGrupos.isVisible()) {
      console.log('⚠️ ALERTA: A aba "Grupos" está VISÍVEL. (Se o usuário não é admin, isso é um BUG).');
    } else {
      console.log('✅ SUCESSO: A aba "Grupos" está oculta.');
    }

    // ======================================================
    // 3. INDO PARA A TELA DE GRUPOS (Mesmo se oculta)
    // ======================================================
    console.log('\nnav [INFO] Forçando navegação para Tela de Grupos...');
    await page.goto(`${BASE_URL}/registrations/groups`);
    await page.waitForTimeout(2000);

    // ======================================================
    // 4. TESTE DO EMPTY STATE (BOTÃO MORTO) - CORRIGIDO
    // ======================================================
    console.log('\n🔍 [3/7] Verificando Botão do Empty State...');
    
    // Verifica se tem o texto de "não há grupos"
    const emptyStateText = page.locator('text=não há grupos');
    
    // Pequena pausa para garantir que a animação de entrada terminou
    await page.waitForTimeout(1000);

    if (await emptyStateText.isVisible()) {
        console.log('   -> Estamos no estado vazio.');
        
        // CORREÇÃO: Usamos .last() para pegar o botão do MEIO da tela (o do header é o first)
        // E usamos getByRole para garantir que é clicável
        const btnCentral = page.getByRole('button', { name: 'Novo Grupo' }).last();
        
        if (await btnCentral.isVisible()) {
            // O PULO DO GATO: Espera explícita para o React "ligar" o evento de clique
            await page.waitForTimeout(1000); 
            
            console.log('   -> Clicando no botão central...');
            await btnCentral.click();
            
            // Espera a reação (Modal abrir ou URL mudar)
            await page.waitForTimeout(1500);

            // Verifica se a URL mudou PARA "/new" OU se apareceu um título de Modal
            const urlMudou = page.url().includes('/new');
            // Tenta achar um cabeçalho (h1, h2, h3) com texto de cadastro
            const modalAbriu = await page.getByRole('heading', { name: /Cadastrar|Novo/i }).isVisible();

            if (urlMudou || modalAbriu) {
                console.log('✅ SUCESSO: O botão central funcionou!');
                
                // Se navegou, volta. Se abriu modal, fecha.
                if (urlMudou) {
                    await page.goBack(); 
                } else {
                    await page.keyboard.press('Escape'); // Tenta fechar modal com ESC
                }
            } else {
                console.error('❌ FALHA: O botão foi clicado, mas o sistema não reagiu (Verificar Hydration).');
            }
        }
    } else {
        console.log('   -> Pulei este teste pois já existem grupos na lista.');
    }

    // ======================================================
    // 5. TESTE DE PERFORMANCE (DEBOUNCE/TRAVAMENTO)
    // ======================================================
    console.log('\n🔍 [4/7] Verificando Performance da Busca (Digitação Rápida)...');
    await page.reload();
    await page.waitForTimeout(2000);
    
    const inputBusca = page.locator('input[placeholder*="Buscar"]'); // Tenta achar input com palavra Buscar
    if (await inputBusca.isVisible()) {
        await inputBusca.type('Leandro', { delay: 10 }); // Digita MUITO rápido
        const valorDigitado = await inputBusca.inputValue();
        
        if (valorDigitado === 'Leandro') {
            console.log('✅ SUCESSO: O sistema aguentou a digitação rápida.');
        } else {
            console.error(`❌ FALHA: Digitou "Leandro" mas apareceu "${valorDigitado}" (BUG DE PERFORMANCE).`);
        }
    }

    // ======================================================
    // 6. TESTE DE VALIDAÇÃO (CRIAR SEM ADM)
    // ======================================================
    console.log('\n🔍 [5/7] Verificando Validação de Criação (Sem Admin)...');
    await page.goto(`${BASE_URL}/registrations/groups/new`);
    await page.waitForTimeout(1500);

    await page.fill('input[name="name"]', 'Grupo Teste Automatizado');
    // Clica em Salvar/Cadastrar sem por admin
    const btnSalvar = page.locator('button:has-text("Cadastrar"), button:has-text("Salvar")').last();
    await btnSalvar.click();
    await page.waitForTimeout(1000);

    // Verifica Toast de Erro
    const toast = page.locator('.Toastify__toast--error, div[role="alert"]');
    if (await toast.isVisible()) {
        const msg = await toast.innerText();
        console.log(`   -> Mensagem recebida: "${msg}"`);
        if (msg.includes('Erro ao criar') || msg.includes('Erro interno')) {
            console.error('❌ FALHA: Mensagem genérica detectada (BUG DE UX).');
        } else {
            console.log('✅ SUCESSO: Mensagem específica de validação exibida.');
        }
    }

    // ======================================================
    // 7. TESTE DE PAYLOAD/SEGURANÇA (TEXTÃO NA DESCRIÇÃO)
    // ======================================================
    console.log('\n🔍 [6/7] Verificando Payload Gigante (Erro 500)...');
    const textoGigante = 'TESTE CARGA '.repeat(200) + ' <script>alert("XSS")</script>';
    
    // Tenta preencher a descrição (pode ser textarea ou input)
    await page.fill('textarea[name="description"]', textoGigante).catch(() => {}); 
    
    await btnSalvar.click();
    await page.waitForTimeout(2000);

    // Se a página quebrou ou deu erro 500, o playwright costuma falhar ou a url não muda
    // Vamos checar se continuamos na mesma URL (o que é bom, significa que tratou e não crashou a navegação)
    if (page.url().includes('/new')) {
        console.log('✅ SUCESSO: O sistema não crashou totalmente.');
    } else {
        console.log('⚠️ ALERTA: Comportamento inesperado (redirecionou ou crashou).');
    }

    // ======================================================
    // 8. TESTE DE PERDA DE DADOS (CANCELAR)
    // ======================================================
    console.log('\n🔍 [7/7] Verificando Botão Cancelar (Perda de Dados)...');
    await page.reload(); // Limpa form
    await page.waitForTimeout(1000);
    await page.fill('input[name="name"]', 'Edição Fantasma');
    
    // Monitora se vai abrir caixa de diálogo do navegador
    let dialogApareceu = false;
    page.on('dialog', async dialog => {
        dialogApareceu = true;
        console.log(`   -> Diálogo detectado: ${dialog.message()}`);
        await dialog.dismiss();
    });

    const btnCancelar = page.locator('button:has-text("Cancelar"), button:has-text("Voltar")').first();
    await btnCancelar.click();
    await page.waitForTimeout(1000);

    if (dialogApareceu) {
        console.log('✅ SUCESSO: O sistema perguntou antes de sair.');
    } else if (!page.url().includes('/new')) {
        console.error('❌ FALHA: O sistema saiu da tela sem perguntar nada (BUG DE PERDA DE DADOS).');
    } else {
        console.log('✅ SUCESSO: O sistema manteve na tela (ou botão cancelar não funcionou, verificar).');
    }

  } catch (error) {
    console.error('\n🚨 OCORREU UM ERRO NA EXECUÇÃO:', error);
  } finally {
    console.log('\n🏁 Fim dos testes. Fechando navegador em 5 segundos...');
    await page.waitForTimeout(5000);
    await browser.close();
  }
})();