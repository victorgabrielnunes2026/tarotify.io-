-- Real catalogue only. No customers, orders, credentials, Pix or availability are fabricated.
insert into public.services(id,slug,name,description,price_cents,duration_minutes,question_limit) values
('00000000-0000-4000-8000-000000000001','uma-pergunta','1 pergunta','Uma leitura direcionada para uma dúvida específica. Entrega por áudio e foto.',700,10,1),
('00000000-0000-4000-8000-000000000002','duas-perguntas','2 perguntas','Orientação sobre duas questões escolhidas por você. Entrega por áudio e foto.',1500,15,2),
('00000000-0000-4000-8000-000000000003','tres-perguntas','3 perguntas','Uma leitura direcionada para três questões. Entrega por áudio e foto.',3000,20,3),
('00000000-0000-4000-8000-000000000004','consulta-completa','Consulta completa','Um olhar aprofundado sobre sua vida emocional, profissional, financeira e pessoal. Entrega por áudio e foto.',8000,60,0),
('00000000-0000-4000-8000-000000000005','templo-de-afrodite','Templo de Afrodite','Sentimentos, intenções e caminhos possíveis para a sua conexão afetiva. Entrega por áudio e foto.',7500,45,0),
('00000000-0000-4000-8000-000000000006','mandala-anual','Mandala Anual','Tendências, desafios e orientações para os próximos doze meses. Entrega por áudio e foto.',15000,90,0),
('00000000-0000-4000-8000-000000000007','mandala-mensal','Mandala Mensal','Amor, carreira, finanças e desenvolvimento pessoal sob a luz de um novo mês. Entrega por áudio e foto.',7000,45,0)
on conflict(id) do nothing;
