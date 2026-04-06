import { Module } from "@nestjs/common";
import { Tariff } from "./tarrif.entity";
import { TypeOrmModule } from "@nestjs/typeorm";
import { TariffsService } from "./tariffs.service";
import { TariffsController } from "./tariffs.controller";

@Module({
  imports: [TypeOrmModule.forFeature([Tariff])],
  providers: [TariffsService],
  controllers: [TariffsController],
  exports: [TariffsService],
})
export class TariffsModule {}