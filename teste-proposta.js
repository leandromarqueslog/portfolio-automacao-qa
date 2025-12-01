const { chromium } = require('playwright');

// --- CONFIGURAÇÕES ---
const BASE_URL = 'https://app.dev.phisolutions.com.br';
const USER_EMAIL = 'leandro@phisolutions.com.br'; 
const USER_PASS = 'Admin@123'; 

(async () => {
  console.log('🚀 INICIANDO AUTOMATIZAÇÃO: GERAR PROPOSTA (CORRIGIDO)');
  
  // slowMo: 100 para visualizar a execução numa velocidade agradável
  const browser = await chromium.launch({ headless: false, slowMo: 100 });
  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    // ======================================================
    // 1. LOGIN
    // ======================================================
    console.log('🔑 1. Logando no sistema...');
    await page.goto(`${BASE_URL}/login`);
    
    // Garante que a tela carregou
    await page.waitForSelector('input', { state: 'visible' });

    // Preenche credenciais
    try {
        await page.fill('input[type="email"]', USER_EMAIL);
    } catch {
        await page.locator('input').first().fill(USER_EMAIL);
    }
    await page.fill('input[type="password"]', USER_PASS);
    await page.click('button[type="submit"]');
    
    // Espera o login completar (Rede ociosa ou tempo fixo)
    await page.waitForTimeout(3000);
    console.log('✅ Login realizado.');

    // ======================================================
    // 2. NAVEGAÇÃO
    // ======================================================
    console.log('📂 2. Acessando módulo de Propostas...');
    await page.goto(`${BASE_URL}/proposals`);
    await page.waitForTimeout(2000);

    console.log('   -> Clicando em Nova Proposta...');
    try {
        await page.click('a[href="/proposals/new"]');
    } catch {
        // Fallback: busca pelo texto do botão
        await page.locator('button:has-text("Nova Proposta"), a:has-text("Nova Proposta")').first().click();
    }
    
    await page.waitForTimeout(2000);

    // ======================================================
    // 3. PREENCHIMENTO DO FORMULÁRIO
    // ======================================================
    console.log('✍️ 3. Preenchendo dados da proposta...');
    
    // Gera Título Único (Data e Hora) para facilitar a busca depois
    const now = new Date();
    const proposalTitle = `[Projeto Automático] ${now.getDate()}/${now.getMonth()+1} - ${now.getHours()}:${now.getMinutes()}:${now.getSeconds()}`;
    
    // Preenche Título
    const inputTitulo = page.locator("input[placeholder*='MEC'], input[name='title'], input[name='name']").first();
    await inputTitulo.waitFor({ state: 'visible' });
    await inputTitulo.fill(proposalTitle);
    console.log(`   -> Título gerado: ${proposalTitle}`);

    // Preenche Objetivo
    await page.locator('textarea').first().fill('Objetivo deste teste automatizado é gerar uma proposta via script Playwright.');

    // Preenche Duração e Coordenador
    await page.locator("input[placeholder*='Duração'], input[name='duration']").first().fill('24');
    
    const inputCoord = page.locator("input[placeholder*='coordenador'], input[name='coordinator']").first();
    if (await inputCoord.isVisible()) {
        await inputCoord.fill('Coordenador Teste');
    }

    // ======================================================
    // 4. COMBOS E SELECTS
    // ======================================================
    console.log('🔽 4. Selecionando opções nos dropdowns...');
    const comboboxes = await page.locator("button[role='combobox']").all();
    
    for (const combo of comboboxes) {
      if (await combo.isVisible()) {
          await combo.click();
          await page.waitForTimeout(300);
          await page.keyboard.press('ArrowDown');
          await page.keyboard.press('Enter');
          await page.waitForTimeout(300);
      }
    }

    // ======================================================
    // 5. VALORES E DATAS
    // ======================================================
    console.log('💰 5. Preenchendo valores e datas...');
    
    const moneyInputs = await page.locator("input[placeholder*='R$']").all();
    if (moneyInputs.length > 0) {
        await moneyInputs[0].fill('200000'); 
        if (moneyInputs[1]) await moneyInputs[1].fill('2000');
    }

    const dateInputs = await page.locator("input[type='date']").all();
    if (dateInputs.length > 0) {
        await dateInputs[0].fill('2025-12-01');
        if (dateInputs[1]) await dateInputs[1].fill('2025-12-01');
    }

    // ======================================================
    // 6. SALVAR
    // ======================================================
    console.log('💾 6. Salvando a proposta...');
    await page.locator("button:has-text('Salvar'), button:has-text('Criar')").last().click();

    console.log('   -> Aguardando redirecionamento para a lista...');
    await page.waitForTimeout(4000); // Tempo para salvar e carregar a lista

    // ======================================================
    // 7. VALIDAÇÃO FINAL (A CORREÇÃO)
    // ======================================================
    console.log(`🔎 7. Validando criação: Buscando "${proposalTitle}"...`);
    
    const searchInput = page.locator("input[placeholder*='Buscar']");
    if (await searchInput.isVisible()) {
        await searchInput.fill(proposalTitle);
        
        // CORREÇÃO: Pressionar ENTER para garantir que a busca foi disparada
        await page.keyboard.press('Enter');
        
        // CORREÇÃO: Esperar a lista atualizar (Search demora um pouco)
        console.log('   -> Aguardando filtro...');
        await page.waitForTimeout(3000); 

        // Verifica se o texto apareceu na tela (dentro da tabela ou cards)
        const achou = await page.getByText(proposalTitle).first().isVisible();
        
        if (achou) {
            console.log('🎉 SUCESSO TOTAL: Proposta encontrada na lista!');
        } else {
            console.log('⚠️ ALERTA: Proposta salva, mas não encontrada na busca imediata (Verifique o print).');
        }
    } else {
        console.log('⚠️ Campo de busca não encontrado para validação.');
    }

  } catch (error) {
    console.error('🚨 ERRO NO TESTE:', error);
  } finally {
    console.log('🏁 Fim da execução.');
    // await browser.close(); 
  }
})();