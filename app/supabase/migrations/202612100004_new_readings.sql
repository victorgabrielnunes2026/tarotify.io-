-- New services from the owner's supplied catalogue. Existing rows/prices are never overwritten.
-- 30 minutes is an editable initial assumption for these seven readings.
insert into services(id,slug,name,description,price_cents,duration_minutes,question_limit) values
('00000000-0000-4000-8000-000000000008','a-chave-dos-caminhos','A Chave dos Caminhos','Identificar bloqueios e explorar possíveis soluções.',3500,30,0),
('00000000-0000-4000-8000-000000000009','alem-do-silencio','Além do Silêncio','Compreender uma conexão marcada pelo afastamento.',4000,30,0),
('00000000-0000-4000-8000-000000000010','entre-dois-caminhos','Entre Dois Caminhos','Analisar duas possibilidades diante de uma decisão.',3500,30,0),
('00000000-0000-4000-8000-000000000011','quebra-de-ciclos','Quebra de Ciclos','Refletir sobre padrões repetitivos.',4500,30,0),
('00000000-0000-4000-8000-000000000012','espelho-da-alma','Espelho da Alma','Autoconhecimento e bloqueios emocionais.',5000,30,0),
('00000000-0000-4000-8000-000000000013','destino-profissional','Destino Profissional','Carreira, oportunidades e decisões.',4000,30,0),
('00000000-0000-4000-8000-000000000014','portal-das-estrelas','Portal das Estrelas','Orientação espiritual e propósito.',5500,30,0)
on conflict do nothing;
