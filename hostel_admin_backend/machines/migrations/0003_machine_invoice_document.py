from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('machines', '0002_machine_serial_number_null'),
    ]

    operations = [
        migrations.AddField(
            model_name='machine',
            name='invoice_document',
            field=models.FileField(blank=True, null=True, upload_to='machine_invoices/'),
        ),
    ]