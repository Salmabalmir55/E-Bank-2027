#!/usr/bin/env bash
# Version Git Bash / Linux des commandes de la video. Usage : source demo_commands.sh
export MSYS_NO_PATHCONV=1
KC=http://localhost:8180/realms/ebank/protocol/openid-connect/token; GW=http://localhost:9999
token(){ curl -s -d grant_type=password -d client_id=ebank-front -d username=$1 -d password=$2 $KC | python -c "import sys,json;print(json.load(sys.stdin)['access_token'])"; }
call(){ curl -s -o /tmp/r.txt -w "HTTP %{http_code}  " -H "Authorization: Bearer $2" "${@:3}" "$1"; head -c 300 /tmp/r.txt; echo; }
demo_securite(){ ref=$1; c1=$(token client1 client123); c2=$(token client2 client123); adv=$(token conseiller1 conseiller123)
  echo "1) sans jeton";            curl -s -o /dev/null -w "HTTP %{http_code}\n" $GW/CREDIT-SERVICE/credits/$ref
  echo "2) proprietaire";          call $GW/CREDIT-SERVICE/credits/$ref $c1
  echo "3) autre client";          call $GW/CREDIT-SERVICE/credits/$ref $c2
  echo "4) client -> dashboard";   call $GW/CREDIT-SERVICE/credits/dashboard $c1
  echo "5) client -> decision";    call $GW/CREDIT-SERVICE/credits/$ref/decision $c1 -X POST -H "Content-Type: application/json" -d '{"decision":"ACCEPTED","reason":"x"}'
  echo "6) conseiller -> dashboard"; call $GW/CREDIT-SERVICE/credits/dashboard $adv; }
demo_demandes_en_base(){ docker exec ebdemo-postgres psql -U ebank -d credit_db -c "select reference,status,channel,created_at from credit_request order by created_at desc limit 5;"; }
stop_notifications(){ powershell -NoProfile -Command "Get-NetTCPConnection -State Listen -LocalPort 8069 | % { Stop-Process -Id \$_.OwningProcess -Force }"; }
start_notifications(){ (nohup ./mvnw -q -f notification-service/pom.xml spring-boot:run > ~/ebdemo-logs/notification-service.log 2>&1 &); }
evenements(){ docker exec ebdemo-kafka /opt/kafka/bin/kafka-console-consumer.sh --bootstrap-server localhost:9092 --topic credit.request.decided --from-beginning --timeout-ms 8000 --property print.key=true --property key.separator="|" 2>/dev/null | grep -F "$1"; }
replay(){ l=$(evenements $1 | tail -1); for i in $(seq 1 ${2:-2}); do echo "$l" | docker exec -i ebdemo-kafka /opt/kafka/bin/kafka-console-producer.sh --bootstrap-server localhost:9092 --topic credit.request.decided --property parse.key=true --property key.separator="|"; done; echo "rejoue ${2:-2} fois"; }
notifs(){ call $GW/NOTIFICATION-SERVICE/notifications/mine $(token ${1:-client1} client123); }
